/**
 * The mark is the product's promise drawn small: a path that stops at a gate
 * (the approval) before it continues.
 */
export function Wordmark({ href }: { href: string }) {
  return (
    <a
      className="brand inline-flex items-center gap-2 text-[17px] font-semibold tracking-tight text-ink no-underline"
      href={href}
      aria-label="IncidentPilot home"
    >
      <svg viewBox="0 0 28 20" width="26" height="19" aria-hidden="true" focusable="false">
        <path d="M1 10h8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M19 10h8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="11" y="3" width="6" height="14" rx="1.6" className="fill-brand" />
      </svg>
      {/* On the narrowest phones the mark alone carries the brand; the link keeps its name. */}
      <span className="max-[379px]:sr-only">IncidentPilot</span>
    </a>
  );
}
