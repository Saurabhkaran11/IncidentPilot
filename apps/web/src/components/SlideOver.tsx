import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

/**
 * A panel that slides in from the right. Built on a modal <dialog>: the browser
 * traps focus inside it, closes it on Escape and returns focus to the control
 * that opened it, with no focus-management code here.
 */
export function SlideOver({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);

  // Leaving the page by Back or a link closes it as well.
  useEffect(() => {
    if (!open) return undefined;
    window.addEventListener('hashchange', onClose);
    return () => window.removeEventListener('hashchange', onClose);
  }, [open, onClose]);

  return (
    <dialog
      ref={dialog}
      className="slideover"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
    >
      {open && (
        <div className="slideover-panel">
          <header className="slideover-head">
            <div>
              <h2 id={titleId}>{title}</h2>
              {subtitle && <div className="slideover-sub">{subtitle}</div>}
            </div>
            <button type="button" className="icon-button" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`}>
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          <div className="slideover-body">{children}</div>
          {footer && <footer className="slideover-foot">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
