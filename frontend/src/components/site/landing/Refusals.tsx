import { useState } from 'react';

import { StatusPill } from '../../ui/StatusPill';
import { REFUSALS } from './content';
import { H3, Section } from './Section';

type FilterKey = 'all' | 'refused' | 'stopped';

/** Narrows the cases to the ones refused outright or stopped to wait. Toggle buttons, so the state is announced. */
function RefusalFilter({ value, onChange }: { value: FilterKey; onChange: (key: FilterKey) => void }) {
  const counts = {
    all: REFUSALS.length,
    refused: REFUSALS.filter((r) => r.tone !== 'awaiting').length,
    stopped: REFUSALS.filter((r) => r.tone === 'awaiting').length,
  };
  const labels: Record<FilterKey, string> = { all: 'All', refused: 'Refused', stopped: 'Stopped' };
  return (
    <div role="group" aria-label="Filter refusal cases" className="flex flex-wrap gap-1.5">
      {(Object.keys(labels) as FilterKey[]).map((key) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className="filter-pill">
          {labels[key]}
          <span className="filter-pill-count">{counts[key]}</span>
        </button>
      ))}
    </div>
  );
}

/** What it refuses to do: each case, what happens instead, and the test that covers it. */
export function Refusals() {
  const [filter, setFilter] = useState<FilterKey>('all');
  const shown = REFUSALS.filter((item) => filter === 'all' || (filter === 'refused') === (item.tone !== 'awaiting'));
  return (
    <Section
      id="refusals"
      title="What it refuses to do"
      intro="An incident tool earns trust by what it will not do at three in the morning. Each case is covered by an automated test."
      surface
    >
      <RefusalFilter value={filter} onChange={setFilter} />
      <ul aria-label="Refusal cases" className="m-0 mt-5 flex list-none flex-col border-t border-line p-0">
        {shown.map((item) => (
          <li key={item.rule} className="grid gap-x-8 gap-y-2 border-b border-line py-5 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
            <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-start">
              <h3 className={H3}>{item.rule}</h3>
              <StatusPill tone={item.tone === 'awaiting' ? 'awaiting' : 'attention'}>
                {item.tone === 'awaiting' ? 'Stopped' : 'Refused'}
              </StatusPill>
            </div>
            <div className="min-w-0">
              <p className="m-0 text-sm leading-6 text-ink">{item.happened}</p>
              <p className="mt-1 mb-0 text-sm leading-6 text-ink-muted">{item.why}</p>
              <p className="mt-2 mb-0 text-xs text-ink-muted">
                Tested in <code className="font-mono break-all">{item.test}</code>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
