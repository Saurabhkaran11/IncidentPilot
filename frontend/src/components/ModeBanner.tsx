import { Cloud, FlaskConical } from 'lucide-react';

import type { Capabilities } from '../types';

/**
 * Says what this deployment actually is. Two honesty requirements live here:
 * fixture data must never look like a live AWS run, and a stub investigator
 * must never be described as an LLM.
 */
export function ModeBanner({ capabilities }: { capabilities: Capabilities }) {
  const live = capabilities.mode === 'aws_live';
  const stubAgent = capabilities.agent_mode === 'stub';

  return (
    <div className={`mode-banner${live ? ' live' : ''}`} role="status">
      {live ? <Cloud size={16} aria-hidden="true" /> : <FlaskConical size={16} aria-hidden="true" />}
      <div>
        {live ? (
          <>
            <b>Live AWS mode.</b> Actions taken here change a real Lambda alias in{' '}
            account {capabilities.applications[0]?.app_id ?? 'the registered application'}.
          </>
        ) : (
          <>
            <b>Simulation mode.</b> Nothing here touches AWS; incidents run on local fixtures.
          </>
        )}{' '}
        <span className="detail">
          {stubAgent ? (
            <>
              The investigator is a rules-based stand-in. No language model is called.
            </>
          ) : (
            <>Investigations run on a language model ({capabilities.agent_mode}).</>
          )}
        </span>
      </div>
    </div>
  );
}
