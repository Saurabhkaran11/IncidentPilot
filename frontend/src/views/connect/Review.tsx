import { Copy, Download } from 'lucide-react';
import { useState } from 'react';

import { Button } from '../../components/ui/Button';
import type { ConnectDraft } from '../../connect/types';
import { slugify } from '../../connect/validate';

export type GeneratedFile = { name: string; contents: string };

/** Every value from steps 1 to 5, read back. `draft` is already trimmed. */
function Summary({ draft }: { draft: ConnectDraft }) {
  const rows: [string, string, boolean?][] = [
    ['Company', draft.company],
    ['Workspace', `${draft.workspace} (${slugify(draft.workspace)})`],
    ['Environment', draft.environment === 'production' ? 'Production' : 'Staging'],
    ['AWS account ID', draft.accountId, true],
    ['Region', draft.region, true],
    ['Display name', `${draft.label} (${slugify(draft.label)})`],
    ['Lambda function', draft.functionName, true],
    ['Alias', draft.aliasName, true],
    ['Execution role ARN', draft.roleArn, true],
    ['CloudWatch log group', draft.logGroup, true],
    ['Results table', draft.resultsTable, true],
    ['Table it must never write to', draft.forbiddenTable, true],
    ['Approvers', draft.approvers.join(', ')],
  ];
  return (
    <section className="connect-summary" aria-labelledby="connect-summary-heading">
      <h3 id="connect-summary-heading">Summary</h3>
      <dl>
        {rows.map(([term, value, mono]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd className={mono ? 'connect-mono' : undefined}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function download(file: GeneratedFile): void {
  const type = file.name.endsWith('.md') ? 'text/markdown' : 'application/json';
  const url = URL.createObjectURL(new Blob([file.contents], { type: `${type};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoked a few seconds later: some browsers read the URL after click() returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function FileBlock({ file, note }: { file: GeneratedFile; note?: string }) {
  const [status, setStatus] = useState('');
  const headingId = `file-${file.name.replace(/[^a-z0-9]+/gi, '-')}`;

  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error('no clipboard');
      await navigator.clipboard.writeText(file.contents);
      setStatus('Copied.');
    } catch {
      setStatus("Couldn't copy in this browser. Select the text in the box and copy it.");
    }
  };

  return (
    <section className="connect-file" aria-labelledby={headingId}>
      <div className="connect-file-head">
        <h3 id={headingId} className="connect-mono">
          {file.name}
        </h3>
        <div className="connect-file-actions">
          {/* The visible word starts the accessible name, which adds the file. */}
          <Button
            size="sm"
            icon={<Copy size={14} aria-hidden="true" />}
            aria-label={`Copy ${file.name}`}
            onClick={() => void copy()}
          >
            Copy
          </Button>
          <Button
            size="sm"
            icon={<Download size={14} aria-hidden="true" />}
            aria-label={`Download ${file.name}`}
            onClick={() => download(file)}
          >
            Download
          </Button>
        </div>
      </div>
      {note && <p className="connect-file-note">{note}</p>}
      <p className="connect-file-status" role="status">
        {status}
      </p>
      {/* Focusable so a keyboard can scroll it and select its text. */}
      <pre tabIndex={0} aria-label={`Contents of ${file.name}`}>
        {file.contents}
      </pre>
    </section>
  );
}

/** The last step: the summary, the four files, and what this page cannot do. */
export function Review({ draft, files, failed = false }: { draft: ConnectDraft; files: GeneratedFile[] | null; failed?: boolean }) {
  return (
    <>
      <Summary draft={draft} />
      <h3 className="connect-files-heading">Generated files</h3>
      {files === null ? (
        <p className={failed ? 'text-sm text-red' : 'text-sm text-ink-muted'} role="status">
          {failed ? "Couldn't generate the files in this browser (it needs a secure https page)." : 'Generating the files…'}
        </p>
      ) : (
        files.map((file) => (
          <FileBlock
            key={file.name}
            file={file}
            note={
              file.name === 'investigator-policy.json'
                ? 'Model access is not part of this policy. It is set up when a real connection is made.'
                : undefined
            }
          />
        ))
      )}
      <p className="connect-closing">
        Preview. IncidentPilot can&apos;t connect to your AWS account from this page yet. Review these files with your
        team.
      </p>
    </>
  );
}
