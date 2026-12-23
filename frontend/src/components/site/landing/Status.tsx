import { Check, CircleCheck, CircleDashed, Copy, Terminal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '../../ui/Button';
import { RUN_COMMANDS, STATUS } from './content';
import { H3, Section } from './Section';

/** The README's commands, so a reader can run the whole incident on their own machine. */
function RunItYourself() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(RUN_COMMANDS.map((line) => line.cmd).join('\n'));
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="mt-12">
      <h3 className={H3}>Run it yourself</h3>
      <p className="mt-1.5 mb-0 text-sm leading-6 text-ink-muted">
        The whole incident runs on your machine in simulation mode. No AWS account and no API key.
      </p>
      <div className="mt-4 min-w-0 overflow-hidden rounded-card border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
            <Terminal size={14} aria-hidden="true" />
            Terminal · macOS and Linux
          </span>
          <Button
            variant="ghost"
            size="sm"
            icon={copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            onClick={copy}
          >
            {copied ? 'Copied' : 'Copy commands'}
          </Button>
        </div>
        <ul className="m-0 flex list-none flex-col gap-3 overflow-x-auto p-4" tabIndex={0} aria-label="Commands">
          {RUN_COMMANDS.map((line) => (
            <li key={line.cmd} className="min-w-0">
              <span className="block text-xs text-ink-muted"># {line.note}</span>
              <code className="block font-mono text-[13px] leading-6 whitespace-pre text-ink">{line.cmd}</code>
            </li>
          ))}
        </ul>
        <p className="m-0 border-t border-line px-4 py-2.5 text-xs text-ink-muted">
          On Windows, use <code className="font-mono">{'.venv\\Scripts\\'}</code> in place of{' '}
          <code className="font-mono">.venv/bin/</code>.
        </p>
        <span className="sr-only" aria-live="polite">
          {copied ? 'Commands copied' : ''}
        </span>
      </div>
    </div>
  );
}

/** Where it stands today: what works, what does not yet, and how to run it. */
export function Status() {
  return (
    <Section
      id="status"
      title="Where it stands today"
      intro="IncidentPilot is early and open source under the MIT licence. This is the honest list."
    >
      <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
        <div>
          <h3 className={H3}>Working now</h3>
          <ul className="m-0 mt-4 flex list-none flex-col gap-3 p-0">
            {STATUS.works.map((line) => (
              <li key={line} className="flex gap-2.5 text-sm leading-6 text-ink">
                <CircleCheck size={16} aria-hidden="true" className="mt-1 shrink-0 text-green-mark" />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className={H3}>Not done yet</h3>
          <ul className="m-0 mt-4 flex list-none flex-col gap-3 p-0">
            {STATUS.pending.map((line) => (
              <li key={line} className="flex gap-2.5 text-sm leading-6 text-ink">
                <CircleDashed size={16} aria-hidden="true" className="mt-1 shrink-0 text-amber-mark" />
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <RunItYourself />
    </Section>
  );
}
