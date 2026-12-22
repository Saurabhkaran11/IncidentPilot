/**
 * Accounts and sessions.
 *
 * MOCK BACKEND -- read before shipping.
 * The control API has no user accounts: it is a single-operator service bound
 * to loopback (see services/api/auth.py). Until it grows real accounts, this
 * module keeps them in the browser's localStorage through `LocalAccountStore`.
 * That is a convenience for trying the product, not a security boundary:
 * anyone with access to this browser profile can read or delete the data, and
 * signing in here grants nothing on the server.
 *
 * Everything outside this file depends only on the `AccountStore` interface
 * and the `useAuth` hook, so a hosted implementation can replace
 * `LocalAccountStore` without touching a screen.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export interface Account {
  id: string;
  name: string;
  email: string;
  workspace: string;
  createdAt: string;
}

export interface SignUpInput {
  name: string;
  email: string;
  workspace: string;
  password: string;
}

export type AuthErrorCode = 'EMAIL_TAKEN' | 'INVALID_CREDENTIALS' | 'STORAGE_UNAVAILABLE';

export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

export interface AccountStore {
  current(): Account | null;
  signUp(input: SignUpInput): Promise<Account>;
  signIn(email: string, password: string): Promise<Account>;
  signOut(): void;
}

export const PASSWORD_MIN_LENGTH = 10;

// ------------------------------------------------------------ local store --

const ACCOUNTS_KEY = 'incidentpilot.accounts.v1';
const SESSION_KEY = 'incidentpilot.session.v1';
const PBKDF2_ITERATIONS = 210_000;

interface StoredAccount extends Account {
  salt: string;
  passwordHash: string;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

/** The password itself is never stored, only a salted PBKDF2 digest. */
async function derive(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    material,
    256,
  );
  return toHex(new Uint8Array(bits));
}

function publicView(stored: StoredAccount): Account {
  const { salt: _salt, passwordHash: _hash, ...account } = stored;
  return account;
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

class LocalAccountStore implements AccountStore {
  private read(): StoredAccount[] {
    try {
      const raw = window.localStorage.getItem(ACCOUNTS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      // Storage can be edited or corrupted; keep only entries with every field.
      const fields = ['id', 'name', 'email', 'workspace', 'createdAt', 'salt', 'passwordHash'];
      return parsed.filter(
        (entry): entry is StoredAccount =>
          typeof entry === 'object' &&
          entry !== null &&
          fields.every((field) => typeof (entry as Record<string, unknown>)[field] === 'string'),
      );
    } catch {
      return [];
    }
  }

  private write(accounts: StoredAccount[]): void {
    try {
      window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch {
      throw new AuthError(
        'STORAGE_UNAVAILABLE',
        'This browser is blocking storage, so the account could not be saved. Allow site data and try again.',
      );
    }
  }

  current(): Account | null {
    try {
      const id = window.localStorage.getItem(SESSION_KEY);
      const stored = id ? this.read().find((account) => account.id === id) : undefined;
      return stored ? publicView(stored) : null;
    } catch {
      return null;
    }
  }

  async signUp(input: SignUpInput): Promise<Account> {
    const email = normaliseEmail(input.email);
    const accounts = this.read();
    if (accounts.some((account) => account.email === email)) {
      throw new AuthError('EMAIL_TAKEN', 'An account with this email already exists in this browser. Sign in instead.');
    }

    const salt = crypto.getRandomValues(new Uint8Array(16));
    const stored: StoredAccount = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      email,
      workspace: input.workspace.trim(),
      createdAt: new Date().toISOString(),
      salt: toHex(salt),
      passwordHash: await derive(input.password, salt),
    };
    this.write([...accounts, stored]);
    this.startSession(stored.id);
    return publicView(stored);
  }

  async signIn(email: string, password: string): Promise<Account> {
    const stored = this.read().find((account) => account.email === normaliseEmail(email));
    // Derive either way so the code path is the same. This hides nothing:
    // the account list sits in this browser's storage in plain text.
    const salt = stored ? fromHex(stored.salt) : new Uint8Array(16);
    const hash = await derive(password, salt);
    if (!stored || hash !== stored.passwordHash) {
      throw new AuthError('INVALID_CREDENTIALS', 'That email and password do not match an account in this browser.');
    }
    this.startSession(stored.id);
    return publicView(stored);
  }

  private startSession(id: string): void {
    try {
      window.localStorage.setItem(SESSION_KEY, id);
    } catch {
      throw new AuthError(
        'STORAGE_UNAVAILABLE',
        'This browser is blocking storage, so you could not be signed in. Allow site data and try again.',
      );
    }
  }

  signOut(): void {
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      /* nothing to clear if storage is unavailable */
    }
  }
}

// ---------------------------------------------------------------- context --

interface AuthContextValue {
  account: Account | null;
  /** True the first time this account reaches the app after creating it. */
  isNewAccount: boolean;
  acknowledgeWelcome: () => void;
  signUp: (input: SignUpInput) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children, store }: { children: ReactNode; store?: AccountStore }) {
  const accounts = useMemo<AccountStore>(() => store ?? new LocalAccountStore(), [store]);
  const [account, setAccount] = useState<Account | null>(() => accounts.current());
  const [isNewAccount, setIsNewAccount] = useState(false);

  // Another tab signing in or out changes localStorage; follow it.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_KEY || event.key === null) setAccount(accounts.current());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [accounts]);

  const signUp = useCallback(
    async (input: SignUpInput) => {
      const created = await accounts.signUp(input);
      setIsNewAccount(true);
      setAccount(created);
    },
    [accounts],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      setAccount(await accounts.signIn(email, password));
    },
    [accounts],
  );

  const signOut = useCallback(() => {
    accounts.signOut();
    setIsNewAccount(false);
    setAccount(null);
  }, [accounts]);

  const acknowledgeWelcome = useCallback(() => setIsNewAccount(false), []);

  const value = useMemo(
    () => ({ account, isNewAccount, acknowledgeWelcome, signUp, signIn, signOut }),
    [account, isNewAccount, acknowledgeWelcome, signUp, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
