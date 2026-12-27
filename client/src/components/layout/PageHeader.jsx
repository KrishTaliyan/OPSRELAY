import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

/** Breadcrumbs, title and actions. `crumbs` lists the parents of the current page. */
export function PageHeader({ title, documentTitle, crumbs = [], description, meta, actions }) {
  useDocumentTitle(documentTitle ?? title);
  return (
    <header className="mb-6">
      {crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-2">
          <ol className="flex flex-wrap items-center gap-1 text-[13px] text-muted">
            {crumbs.map(({ label, to }) => (
              <li key={to} className="flex items-center gap-1">
                <Link to={to} className="hover:text-ink">
                  {label}
                </Link>
                <ChevronRight className="size-3.5" aria-hidden />
              </li>
            ))}
            <li aria-current="page" className="max-w-64 truncate text-soft">
              {documentTitle ?? title}
            </li>
          </ol>
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-1.5 max-w-prose text-[15px] text-muted">{description}</p>}
          {meta && <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">{meta}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
