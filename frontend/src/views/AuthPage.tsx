'use client';

import { AnimatePresence, motion } from 'motion/react';
import { CircleAlert, KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';

import { AuthError, PASSWORD_MIN_LENGTH, useAuth } from '../auth';
import { Field } from '../components/Field';
import { NAV_LINK, SiteNav } from '../components/site/SiteChrome';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { revealVariants } from '../motion';
import { paths, safeNext } from '../router';

type Mode = 'signin' | 'signup';
type FieldName = 'name' | 'email' | 'workspace' | 'password';
type Errors = Partial<Record<FieldName, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(mode: Mode, values: Record<FieldName, string>): Errors {
  const errors: Errors = {};
  if (mode === 'signup' && !values.name.trim()) errors.name = 'Enter your name.';
  if (!values.email.trim()) errors.email = 'Enter your email address.';
  else if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = 'Enter an email address like name@company.com.';
  if (mode === 'signup' && !values.workspace.trim()) errors.workspace = 'Name your workspace, for example your team.';
  if (!values.password) errors.password = 'Enter your password.';
  else if (mode === 'signup' && values.password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  return errors;
}

const COPY: Record<Mode, { title: string; lede: string; submit: string; busy: string }> = {
  signup: {
    title: 'Create your account',
    lede: 'Create an account and run your first incident in simulation mode.',
    submit: 'Create account',
    busy: 'Creating account…',
  },
  signin: {
    title: 'Sign in',
    lede: 'Pick up where you left off.',
    submit: 'Sign in',
    busy: 'Signing in…',
  },
};

export function AuthPage({ mode }: { mode: Mode }) {
  const { signIn, signUp } = useAuth();
  const [values, setValues] = useState<Record<FieldName, string>>({ name: '', email: '', workspace: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const copy = COPY[mode];
  // Keep a safe ?next= on the link to the other form, so someone who meant to
  // sign in rather than sign up still lands where they were heading. Read
  // after mount: the address is not known while rendering on the server.
  const [nextQuery, setNextQuery] = useState('');
  useEffect(() => {
    const next = safeNext(new URLSearchParams(window.location.search).get('next'));
    setNextQuery(next ? `?next=${encodeURIComponent(next)}` : '');
  }, []);

  const bind = (name: FieldName) => ({
    name,
    value: values[name],
    error: errors[name] ?? null,
    disabled: busy,
    onChange: (event: { target: { value: string } }) => {
      setValues((previous) => ({ ...previous, [name]: event.target.value }));
      if (errors[name]) setErrors((previous) => ({ ...previous, [name]: undefined }));
    },
  });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validate(mode, values);
    setErrors(found);
    setFormError(null);
    const firstInvalid = (Object.keys(found) as FieldName[])[0];
    if (firstInvalid) {
      event.currentTarget.querySelector<HTMLInputElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') await signUp(values);
      else await signIn(values.email, values.password);
      // The (auth) layout moves a signed-in visitor on to the dashboard.
    } catch (caught) {
      if (caught instanceof AuthError && caught.code === 'EMAIL_TAKEN') {
        setErrors({ email: caught.message });
      } else if (caught instanceof AuthError) {
        setFormError(caught.message);
      } else {
        setFormError('Something went wrong on this device. Reload the page and try again.');
      }
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-canvas text-ink">
      <SiteNav onSkip={() => document.getElementById('main')?.focus()}>
        <a className={NAV_LINK} href={paths.landing}>
          Product
        </a>
        <a className={NAV_LINK} href={paths.notes}>
          Field notes
        </a>
      </SiteNav>

      <main className="relative overflow-hidden px-5 py-10 sm:py-16" id="main" tabIndex={-1}>
        <div className="relative mx-auto w-full max-w-[26rem]">
          <Card flush bodyClassName="p-6 sm:p-7">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{copy.title}</h1>
            <p className="mt-1.5 mb-6 text-sm text-ink-muted">{copy.lede}</p>

            <form onSubmit={(event) => void submit(event)} noValidate>
              <AnimatePresence initial={false}>
                {formError && (
                  <motion.div
                    className="mb-4 flex items-start gap-2 rounded-control border border-red-line bg-red-soft px-3 py-2.5 text-sm text-red"
                    role="alert"
                    variants={revealVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                    <p className="m-0">{formError}</p>
                  </motion.div>
                )}
              </AnimatePresence>

              {mode === 'signup' && <Field label="Full name" autoComplete="name" autoFocus {...bind('name')} />}
              <Field
                label="Work email"
                type="email"
                autoComplete="email"
                inputMode="email"
                autoFocus={mode === 'signin'}
                {...bind('email')}
              />
              {mode === 'signup' && (
                <Field
                  label="Workspace name"
                  hint="Usually your team or company."
                  autoComplete="organization"
                  {...bind('workspace')}
                />
              )}
              <Field
                label="Password"
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                hint={mode === 'signup' ? `At least ${PASSWORD_MIN_LENGTH} characters.` : undefined}
                {...bind('password')}
              />

              <Button type="submit" variant="primary" busy={busy} className="mt-2 w-full">
                {busy ? copy.busy : copy.submit}
              </Button>
            </form>

            <p className="mt-5 mb-0 text-center text-sm text-ink-muted">
              {mode === 'signup' ? (
                <>
                  Already have an account?{' '}
                  <a className="font-medium" href={paths.signin + nextQuery}>
                    Sign in
                  </a>
                </>
              ) : (
                <>
                  New to IncidentPilot?{' '}
                  <a className="font-medium" href={paths.signup + nextQuery}>
                    Create an account
                  </a>
                </>
              )}
            </p>
          </Card>

          <aside
            className="mt-4 flex items-start gap-2.5 rounded-card border border-line bg-surface px-4 py-3 text-[13px] leading-5 text-ink-muted"
            aria-label="Password advice"
          >
            <KeyRound size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-muted" />
            <p className="m-0">Do not reuse a password from another service.</p>
          </aside>
        </div>
      </main>
    </div>
  );
}
