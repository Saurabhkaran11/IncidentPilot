import { CircleAlert, Plus, X } from 'lucide-react';
import { useId } from 'react';
import type { SelectHTMLAttributes } from 'react';

import { Button } from '../../components/ui/Button';
import { cx } from '../../components/ui/cx';

/** The inline error under a control, in the same form as Field's. */
function ErrorText({ id, children }: { id: string; children: string }) {
  return (
    <p className="mt-1.5 mb-0 flex items-center gap-1.5 text-xs font-medium text-red" id={id}>
      <CircleAlert size={13} aria-hidden="true" className="shrink-0" />
      {children}
    </p>
  );
}

const CONTROL =
  'h-10 w-full rounded-control border bg-surface px-3 text-sm text-ink focus:border-brand';

/** A native select laid out like Field: label, control, hint or error. */
export function SelectField({
  label,
  hint,
  error,
  placeholder,
  options,
  ...select
}: {
  label: string;
  hint?: string;
  error?: string | null;
  placeholder: string;
  options: readonly string[];
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'className'>) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(CONTROL, error ? 'border-red' : 'border-line-control')}
        {...select}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {hint && !error && (
        <p className="mt-1.5 mb-0 text-xs text-ink-muted" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}

/** A labelled group of radio buttons. */
export function RadioGroup<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: T;
  options: { value: T; label: string; hint: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="mb-4 min-w-0 border-0 p-0">
      <legend className="mb-1.5 p-0 text-sm font-medium text-ink">{legend}</legend>
      <div className="connect-radios">
        {options.map((option) => (
          <label key={option.value} className="connect-radio">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>
              <span className="block text-sm font-medium text-ink">{option.label}</span>
              <span className="block text-xs text-ink-muted">{option.hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** One email field per approver, with add and remove. One error covers the list. */
export function ApproverList({
  values,
  error,
  onChange,
}: {
  values: string[];
  error?: string | null;
  onChange: (values: string[]) => void;
}) {
  const id = useId();
  const rows = values.length > 0 ? values : [''];
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <fieldset className="mb-4 min-w-0 border-0 p-0">
      <legend className="mb-1.5 p-0 text-sm font-medium text-ink">Approver emails</legend>
      <p className="mt-0 mb-3 text-xs text-ink-muted" id={hintId}>
        People who may approve a plan for this product. Approvers are not enforced yet: today the backend has one
        shared operator, so this list is recorded in the setup summary only.
      </p>
      <ul className="m-0 list-none p-0">
        {rows.map((value, index) => {
          const inputId = `${id}-${index}`;
          const label = index === 0 ? 'Approver email' : `Approver email ${index + 1}`;
          return (
            <li key={index} className="connect-approver">
              <label htmlFor={inputId} className="sr-only">
                {label}
              </label>
              <input
                id={inputId}
                name={`approvers-${index}`}
                type="email"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="name@company.com"
                value={value}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : hintId}
                className={cx(CONTROL, 'placeholder:text-ink-faint', error ? 'border-red' : 'border-line-control')}
                onChange={(event) => onChange(rows.map((v, i) => (i === index ? event.target.value : v)))}
              />
              {rows.length > 1 && (
                <button
                  type="button"
                  className="connect-icon-button"
                  aria-label={`Remove ${label.toLowerCase()}`}
                  onClick={() => onChange(rows.filter((_, i) => i !== index))}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <ErrorText id={errorId}>{error}</ErrorText>}
      <Button size="sm" icon={<Plus size={14} aria-hidden="true" />} className="mt-3" onClick={() => onChange([...rows, ''])}>
        Add approver
      </Button>
    </fieldset>
  );
}
