import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import '../../styles/ui.css';

/**
 * A long identifier, shortened to fit with an ellipsis, plus an icon button
 * that copies the whole value. The full value is also the code's title, so a
 * hover shows it and nothing is lost to the truncation.
 */
export function CopyId({ value, className }: { value: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* Clipboard blocked: the value stays selectable in the code element. */
    }
  };

  return (
    <span className={['copy-id', className ?? ''].filter(Boolean).join(' ')}>
      <code title={value}>{value}</code>
      <button
        type="button"
        className="copy-id-button"
        onClick={() => void copy()}
        aria-label={copied ? `Copied ${value}` : `Copy ${value}`}
        title={copied ? 'Copied' : 'Copy'}
      >
        {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
      </button>
    </span>
  );
}
