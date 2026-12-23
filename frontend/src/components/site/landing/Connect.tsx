import { Check } from 'lucide-react';

import { cx } from '../../ui/cx';
import { DETAILS, SETUP_STEPS, SUPPORTED } from './content';
import { H3, Section } from './Section';

/** What you connect: the one setup supported today, and the details the setup asks for. */
export function Connect() {
  return (
    <Section
      id="connect"
      title="What you connect"
      intro="Today IncidentPilot supports one shape of service: an AWS Lambda function behind an alias, writing its results to DynamoDB."
    >
      <div className="grid gap-x-12 gap-y-10 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div>
          <h3 className={H3}>Supported today</h3>
          <dl className="m-0 mt-4 flex flex-col border-t border-line">
            {SUPPORTED.map((item) => (
              <div key={item.name} className="border-b border-line py-3.5">
                <dt className={cx('text-sm font-medium text-ink', item.mono && 'font-mono text-[13px]')}>{item.name}</dt>
                <dd className="m-0 mt-1 text-sm leading-6 text-ink-muted">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3 className={H3}>What the setup asks for</h3>
          <ul className="m-0 mt-4 flex list-none flex-col gap-2.5 p-0">
            {DETAILS.map((detail) => (
              <li key={detail} className="flex gap-2.5 text-sm leading-6 text-ink">
                <Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-ink-muted" />
                {detail}
              </li>
            ))}
          </ul>
          <p className="mt-5 mb-0 text-sm leading-6 text-ink-muted">
            Anything else, such as containers or several functions per service, is not supported yet.
          </p>
        </div>
      </div>
    </Section>
  );
}

/** Set up in steps: the setup's six steps as a preview, with the honest note that it cannot connect yet. */
export function Setup({ href }: { href: string }) {
  return (
    <Section
      id="setup"
      title="Set up in steps"
      intro="Connect your product takes six steps and ends with the files a connection would use, for your team to review."
      surface
    >
      <ol aria-label="Setup steps" className="m-0 grid list-none gap-x-10 border-t border-line p-0 sm:grid-cols-2">
        {SETUP_STEPS.map((step) => (
          <li key={step.title} className="border-b border-line py-4">
            <h3 className={H3}>{step.title}</h3>
            <p className="mt-1 mb-0 text-sm leading-6 text-ink-muted">{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-col gap-4 rounded-card border border-amber-line bg-amber-soft px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="m-0 text-sm leading-6 text-ink">
          <span className="font-semibold">Preview.</span> IncidentPilot can’t connect to your AWS account from the site
          yet. The setup checks every detail and generates the files; nothing is connected.
        </p>
        <a
          href={href}
          className="shrink-0 text-sm font-medium whitespace-nowrap text-brand underline underline-offset-4 hover:text-brand-strong"
        >
          Start the setup
        </a>
      </div>
    </Section>
  );
}
