import { OctagonX, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { cx } from './cx';

export interface Refusal {
  /** The rule that stopped it, in a few words: "Plan fingerprint mismatch". */
  rule: string;
  /** What happened, in one sentence. */
  happened: ReactNode;
  /** Why it stopped, and what the person does next. */
  why: ReactNode;
  /** attention (red): refused or failed. awaiting (amber): stopped and waiting on a person. */
  tone?: 'attention' | 'awaiting';
  /** The word under the rule. Defaults to "Refused" (attention) or "Stopped" (awaiting); use another word for an error that is not a refusal. */
  label?: string;
}

/**
 * One refusal as a structured row: the rule, what happened, and why it
 * stopped. The icon and the word "Refused" or "Stopped" carry the meaning, the
 * tone only repeats it.
 */
export function RefusalRow({ item, headingLevel: Heading = 'h3' }: { item: Refusal; headingLevel?: 'h3' | 'h4' }) {
  const tone = item.tone ?? 'attention';
  const Icon = tone === 'attention' ? OctagonX : TriangleAlert;
  return (
    <li className="grid gap-x-6 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="flex items-start gap-2">
        <Icon
          size={16}
          aria-hidden="true"
          className={cx('mt-0.5 shrink-0', tone === 'attention' ? 'text-red-mark' : 'text-amber-mark')}
        />
        <div>
          <Heading className="text-sm font-semibold text-ink">{item.rule}</Heading>
          <p className={cx('m-0 text-xs font-medium', tone === 'attention' ? 'text-red' : 'text-amber')}>
            {item.label ?? (tone === 'attention' ? 'Refused' : 'Stopped')}
          </p>
        </div>
      </div>
      <div>
        <p className="m-0 text-xs font-medium text-ink-muted">What happened</p>
        <div className="mt-0.5 text-sm text-ink">{item.happened}</div>
      </div>
      <div>
        <p className="m-0 text-xs font-medium text-ink-muted">Why it stopped</p>
        <div className="mt-0.5 text-sm text-ink">{item.why}</div>
      </div>
    </li>
  );
}

/** A hairline-divided list of refusals in one card. */
export function RefusalList({
  items,
  label,
  className,
  headingLevel,
}: {
  items: Refusal[];
  /** Names the list for assistive technology. */
  label: string;
  className?: string;
  headingLevel?: 'h3' | 'h4';
}) {
  return (
    <ul
      aria-label={label}
      className={cx(
        'm-0 list-none divide-y divide-line rounded-card border border-line bg-surface p-0 shadow-card',
        className,
      )}
    >
      {items.map((item) => (
        <RefusalRow key={item.rule} item={item} headingLevel={headingLevel} />
      ))}
    </ul>
  );
}
