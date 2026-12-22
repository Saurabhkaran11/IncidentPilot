import { AnimatePresence, motion } from 'motion/react';
import { CircleAlert, Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';
import type { InputHTMLAttributes } from 'react';

import { revealVariants } from '../motion';
import { cx } from './ui/cx';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> {
  label: string;
  hint?: string;
  error?: string | null;
}

/** Label, input, hint and inline error wired together for assistive tech. */
export function Field({ label, hint, error, type = 'text', ...input }: Props) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';
  // The hint is replaced by the error while one is showing, so point at whichever is on screen.
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && revealed ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(
            'h-10 w-full rounded-control border bg-surface px-3 text-sm text-ink placeholder:text-ink-faint',
            'focus:border-brand disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-muted',
            error ? 'border-red' : 'border-line-control',
            isPassword && 'pr-10',
          )}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            className="absolute top-1 right-1 grid size-8 place-items-center rounded-control text-ink-muted hover:bg-subtle hover:text-ink"
            onClick={() => setRevealed((value) => !value)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
          >
            {revealed ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        )}
      </div>
      {hint && !error && (
        <p className="mt-1.5 mb-0 text-xs text-ink-muted" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            className="mt-1.5 mb-0 flex items-center gap-1.5 text-xs font-medium text-red"
            id={`${id}-error`}
            variants={revealVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <CircleAlert size={13} aria-hidden="true" className="shrink-0" />
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
