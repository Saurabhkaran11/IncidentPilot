'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { AuthError, PASSWORD_MIN_LENGTH, useAuth } from '../auth';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Wordmark } from '../components/Wordmark';
import { revealVariants } from '../motion';
import { paths } from '../router';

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
    <div className="auth">
      <aside className="auth-aside">
        <Wordmark href={paths.landing} tone="light" />
        <div className="auth-aside-body">
          <p className="auth-statement">The agent finds the cause. You approve the fix.</p>
          <ul>
            <li>Evidence from logs, deployments and configuration, with its source.</li>
            <li>One bounded rollback plan that expires if you wait too long.</li>
            <li>A receipt that accounts for every affected request.</li>
          </ul>
        </div>
      </aside>

      <main className="auth-main" id="main">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <Wordmark href={paths.landing} />
          </div>
          <h1>{copy.title}</h1>
          <p className="auth-lede">{copy.lede}</p>

          <form onSubmit={(event) => void submit(event)} noValidate>
            <AnimatePresence initial={false}>
              {formError && (
                <motion.div
                  className="alert error"
                  role="alert"
                  variants={revealVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  <span aria-hidden="true">!</span>
                  <div className="body">
                    <p>{formError}</p>
                  </div>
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

            <Button type="submit" variant="primary" size="large" busy={busy} className="auth-submit">
              {busy ? copy.busy : copy.submit}
            </Button>
          </form>

          <p className="auth-switch">
            {mode === 'signup' ? (
              <>
                Already have an account? <a href={paths.signin}>Sign in</a>
              </>
            ) : (
              <>
                New to IncidentPilot? <a href={paths.signup}>Create an account</a>
              </>
            )}
          </p>

          <p className="auth-disclosure">
            In this build, accounts are saved in this browser only and are not sent anywhere. Do not reuse a password
            from another service.
          </p>
        </div>
      </main>
    </div>
  );
}
