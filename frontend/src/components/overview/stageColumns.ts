import type { IncidentState } from '../../types';
import type { PillTone } from '../ui/StatusPill';

export type ColumnKey = 'investigating' | 'needs_information' | 'awaiting' | 'recovering' | 'recovered' | 'attention';

export interface StageColumn {
  key: ColumnKey;
  title: string;
  states: IncidentState[];
  /** One of the five status tones; the title says the same in words. */
  tone: PillTone;
  /** What an empty column says, so zero never looks like a blank or a loading column. */
  empty: string;
}

/**
 * The handover board's stages, left to right. Every incident state belongs to
 * exactly one column, so the column counts always add up to the list.
 */
export const COLUMNS: StageColumn[] = [
  { key: 'investigating', title: 'Investigating', states: ['detected', 'investigating'], tone: 'progress', empty: 'Nothing being investigated.' },
  { key: 'needs_information', title: 'Needs information', states: ['needs_information'], tone: 'neutral', empty: 'No questions open.' },
  { key: 'awaiting', title: 'Awaiting approval', states: ['awaiting_approval'], tone: 'awaiting', empty: 'Nothing is waiting on you.' },
  { key: 'recovering', title: 'Recovering', states: ['applying', 'verifying', 'replaying'], tone: 'progress', empty: 'No recovery running.' },
  { key: 'recovered', title: 'Recovered', states: ['recovered', 'service_restored_pending_requests'], tone: 'recovered', empty: 'None recovered yet.' },
  { key: 'attention', title: 'Needs attention', states: ['needs_attention', 'rejected'], tone: 'attention', empty: 'Nothing needs attention.' },
];

const BY_STATE = new Map<IncidentState, ColumnKey>(COLUMNS.flatMap((c) => c.states.map((s) => [s, c.key] as const)));

export function columnOf(state: IncidentState): ColumnKey {
  const key = BY_STATE.get(state);
  // Unreachable while COLUMNS covers every state; a state the API adds later
  // lands where a person will look at it rather than vanishing from the count.
  return key ?? 'attention';
}
