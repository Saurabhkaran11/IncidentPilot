import type { ReactNode } from 'react';

import '../../styles/ui.css';

/**
 * The one page header every workspace page uses: the title, one line on what
 * the page is for, optional facts under it and actions on the right.
 */
export function PageHeader({
  title,
  intro,
  meta,
  actions,
}: {
  title: string;
  intro: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        <h1>{title}</h1>
        <p className="page-header-intro">{intro}</p>
        {meta && <div className="page-header-meta">{meta}</div>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}
