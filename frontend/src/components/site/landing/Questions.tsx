import { ChevronDown } from 'lucide-react';

import { NOTES } from '../../../content/notes';
import { paths } from '../../../router';
import { QUESTIONS } from './content';
import { Section } from './Section';

/** Questions a buyer asks first, answered only as far as the product can back. */
export function Questions() {
  return (
    <Section id="faq" title="Questions" intro="Plain answers, including the ones that are not flattering yet." surface>
      <div className="border-t border-line">
        {QUESTIONS.map((item) => (
          <details key={item.q} className="group border-b border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[15px] font-[560] text-ink [&::-webkit-details-marker]:hidden">
              <span>{item.q}</span>
              <ChevronDown
                size={18}
                aria-hidden="true"
                className="shrink-0 text-ink-muted transition-transform motion-reduce:transition-none group-open:rotate-180"
              />
            </summary>
            <p className="m-0 max-w-[68ch] pb-5 text-sm leading-6 text-ink-muted">
              {item.a}
              {item.note && (
                <>
                  {' '}
                  <a className="font-medium text-brand underline-offset-4 hover:underline" href={paths.note(item.note)}>
                    Read the field note: {NOTES.find((n) => n.slug === item.note)?.title}
                  </a>
                </>
              )}
            </p>
          </details>
        ))}
      </div>
    </Section>
  );
}
