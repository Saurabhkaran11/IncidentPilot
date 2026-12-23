import { REPO_URL } from '../SiteChrome';
import { IDENTITIES } from './content';
import { H3, Section } from './Section';

/** Permissions and security: the separate identities from docs/permissions.md. */
export function Security() {
  return (
    <Section
      id="security"
      title="Permissions and security"
      intro="The investigator and the executor are separate identities. Sharing a code repository is not sharing an IAM role."
    >
      <ul className="m-0 flex list-none flex-col border-t border-line p-0">
        {IDENTITIES.map((identity) => (
          <li key={identity.title} className="grid gap-x-8 gap-y-3 border-b border-line py-6 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
            <h3 className={H3}>{identity.title}</h3>
            <div className="min-w-0">
              <p className="m-0 text-sm leading-6 text-ink">{identity.body}</p>
              {identity.actions && (
                <ul className="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0" aria-label={`${identity.title.split(':')[0]} scope`}>
                  {identity.actions.map((action) => (
                    <li key={action}>
                      <code className="inline-block rounded-control border border-line bg-subtle px-1.5 py-0.5 font-mono text-xs text-ink">
                        {action}
                      </code>{' '}
                    </li>
                  ))}
                </ul>
              )}
              {identity.facts && (
                // Checks, not IAM actions, so plain text rather than code.
                <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm text-ink" aria-label={`${identity.title.split(':')[0]} checks`}>
                  {identity.facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              )}
              <p className="mt-3 mb-0 text-sm leading-6 text-ink-muted">{identity.absent}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 mb-0 text-sm">
        <a
          href={`${REPO_URL}/blob/main/docs/permissions.md`}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-brand underline underline-offset-4 hover:text-brand-strong"
        >
          Read the permission design<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </Section>
  );
}
