import { STEPS } from './content';
import { H3, Section } from './Section';

/** Detect, investigate, approve, recover, receipt: each step names who acts and what it may touch. */
export function HowItWorks() {
  return (
    <Section
      id="how-it-works"
      title="How a recovery runs"
      intro="The part that reads cannot change anything, and the part that changes things acts only on a plan a person approved."
    >
      <ol aria-label="Recovery steps" className="m-0 flex list-none flex-col border-t border-line p-0">
        {STEPS.map((step) => (
          <li
            key={step.title}
            className="grid gap-x-8 gap-y-3 border-b border-line py-6 md:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_minmax(0,1fr)]"
          >
            <div>
              <h3 className={H3}>{step.title}</h3>
              {step.gate && (
                <p className="mt-1 mb-0 text-xs font-medium text-amber">Waits for a person</p>
              )}
            </div>
            <div>
              <p className="m-0 text-sm text-ink-muted">
                <span className="font-medium text-ink">Who acts:</span> {step.who}
              </p>
              <p className="mt-1.5 mb-0 text-sm leading-6 text-ink-muted">{step.body}</p>
            </div>
            <p className="m-0 text-sm leading-6 text-ink-muted">
              <span className="font-medium text-ink">May touch:</span> {step.touches}
            </p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
