import type { ReactNode } from 'react';

import { STATE_META } from '../format';
import type { IncidentState } from '../types';
import { StatusPill } from './ui/StatusPill';
import type { PillTone } from './ui/StatusPill';

export type Tone = 'neutral' | 'busy' | 'pending' | 'good' | 'warn' | 'bad';

/** The older tone names, mapped onto the one set of status tones. */
const PILL_TONE: Record<Tone, PillTone> = {
  neutral: 'neutral',
  busy: 'progress',
  pending: 'awaiting',
  good: 'recovered',
  warn: 'awaiting',
  bad: 'attention',
};

/** Kept for the screens that still use it: one status pill, the same everywhere. */
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <StatusPill tone={PILL_TONE[tone]}>{children}</StatusPill>;
}

/** State is always spelled out; the colour only reinforces the word. */
export function StateBadge({ state }: { state: IncidentState }) {
  const meta = STATE_META[state];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
