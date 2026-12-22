import { Check, Copy } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

/**
 * ILLUSTRATIVE DATA. The receipt the landing page's simulated incident ends
 * on. Its fields follow the Receipt model in packages/domain/models.py and
 * the check names the executor writes (services/executor/rollback_executor.py).
 * The plan digest is not a receipt field: it lives on the approval, so it is
 * shown here in an `approval` block joined in for the example, and the
 * caption says so. IDs, hashes and timings are made up.
 */
const RECEIPT = {
  schema_version: '1.0',
  receipt_id: 'rcp_7Q2M9C4K1F',
  incident_id: 'inc_3X8PZ6WD0B',
  mode: 'fixture',
  outcome: 'recovered',
  plan_id: 'pln_4N0B7R2T5H',
  approval: {
    approval_id: 'apr_1T9DK3M8QS',
    approved_by: 'you',
    plan_digest: 'sha256:32ab911c3d8eb3f72f319d19ca7168593e4571238ce7cabdb01ed5abf8c9da42',
  },
  applied_version: '6',
  verification: [
    { check: 'alias_version', passed: true, details: 'alias "live" -> version 6' },
    { check: 'canary_invocation', passed: true, details: 'completed in 184 ms' },
    { check: 'canary_result_and_hash', passed: true, details: 'result matches known-good output' },
  ],
  requests: [
    { request_id: 'invoice-a', outcome: 'completed', result_id: 'res_A41F7' },
    { request_id: 'invoice-b', outcome: 'completed', result_id: 'res_B92C3' },
    { request_id: 'invoice-c', outcome: 'completed', result_id: 'res_C05E8' },
  ],
  unresolved_request_ids: [],
  timing_ms: { rollback: 412, canary: 184, replay: 936 },
  created_at: '2026-12-21T18:55:41Z',
};

const SOURCE = JSON.stringify(RECEIPT, null, 2);

/**
 * A small JSON highlighter: keys, strings, numbers, booleans and null each
 * get a class; punctuation and whitespace pass through. Enough for a fixed,
 * trusted sample; not a general-purpose parser.
 */
const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

function highlight(source: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of source.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) out.push(source.slice(last, index));
    const [whole, string, colon, bool] = match;
    if (string !== undefined && colon !== undefined) {
      out.push(
        <Fragment key={index}>
          <span className="json-key">{string}</span>
          {colon}
        </Fragment>,
      );
    } else if (string !== undefined) {
      out.push(
        <span key={index} className="json-string">
          {string}
        </span>,
      );
    } else {
      out.push(
        <span key={index} className={bool !== undefined || whole === 'null' ? 'json-literal' : 'json-number'}>
          {whole}
        </span>,
      );
    }
    last = index + whole.length;
  }
  if (last < source.length) out.push(source.slice(last));
  return out;
}

const HIGHLIGHTED = highlight(SOURCE);

export function SampleReceipt() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = () => {
    void navigator.clipboard?.writeText(SOURCE).then(() => {
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <section className="receipt" aria-labelledby="sim-receipt-title">
      <header className="receipt-head">
        <div>
          <h3 id="sim-receipt-title">Sample recovery receipt</h3>
          <p>
            Fields follow the receipt schema. The approval block, with the plan fingerprint, is joined in for this
            example; IDs and timings are made up.
          </p>
        </div>
        <button type="button" className="receipt-copy" onClick={copy}>
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy JSON'}
        </button>
      </header>
      {/* Scrollable, so it must be reachable from the keyboard. */}
      <pre className="receipt-code" tabIndex={0} aria-label="Sample receipt as JSON">
        <code>{HIGHLIGHTED}</code>
      </pre>
      {/* aria-live rather than role="status": the card already has one status region. */}
      <span className="visually-hidden" aria-live="polite">
        {copied ? 'Receipt copied to the clipboard.' : ''}
      </span>
    </section>
  );
}
