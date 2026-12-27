import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../ui/Button.jsx';

function SortHeader({ column, sort, onSort }) {
  if (!column.sortKey || !onSort) return column.header;
  const isActive = sort.sortBy === column.sortKey;
  const Icon = !isActive ? ChevronsUpDown : sort.sortOrder === 'asc' ? ArrowUp : ArrowDown;
  const nextOrder = isActive && sort.sortOrder === 'desc' ? 'asc' : 'desc';
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1 hover:text-ink ${isActive ? 'text-ink' : ''}`}
      onClick={() => onSort({ sortBy: column.sortKey, sortOrder: nextOrder })}
    >
      {column.header}
      <Icon className="size-3" aria-hidden />
    </button>
  );
}

const ariaSort = (column, sort) => {
  if (!column.sortKey || sort?.sortBy !== column.sortKey) return undefined;
  return sort.sortOrder === 'asc' ? 'ascending' : 'descending';
};

/**
 * A table on wide screens and a list of cards on small ones.
 *
 * Columns: { key, header, cell(row), sortKey?, primary?, className? }. The primary column holds
 * the row's real link, so keyboard and screen reader users get the same navigation that a
 * mouse user gets by clicking anywhere on the row.
 */
export function DataTable({ caption, columns, rows, getHref, sort, onSort }) {
  const navigate = useNavigate();
  const primary = columns.find((column) => column.primary);
  const secondary = columns.filter((column) => column !== primary);

  const openRow = (event, row) => {
    // Leave links, buttons and text selection alone.
    if (!getHref || event.target.closest('a, button, select') || window.getSelection()?.toString()) return;
    navigate(getHref(row));
  };
  const primaryCell = (row) =>
    getHref ? (
      <Link to={getHref(row)} className="font-medium text-ink hover:text-accent">
        {primary.cell(row)}
      </Link>
    ) : (
      primary.cell(row)
    );

  return (
    <>
      <div className="hidden overflow-x-auto xl:block">
        <table className="w-full text-left [--cell-x:0.5rem] min-[1400px]:[--cell-x:0.75rem]">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line bg-raised/45 text-xs text-muted">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={ariaSort(column, sort)}
                  className="px-(--cell-x) py-3 font-medium whitespace-nowrap first:pl-5 last:pr-5"
                >
                  <SortHeader column={column} sort={sort} onSort={onSort} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={(event) => openRow(event, row)}
                className={`border-b border-line/60 last:border-0 ${getHref ? 'cursor-pointer transition-[background-color,box-shadow] hover:bg-accent/7 hover:shadow-[inset_3px_0_var(--color-accent)]' : ''}`}
              >
                {columns.map((column) => (
                  <td key={column.key} className={`px-(--cell-x) py-3.5 first:pl-5 last:pr-5 ${column.className ?? ''}`}>
                    {column === primary ? primaryCell(row) : column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-line xl:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={row.id} className="p-4" onClick={(event) => openRow(event, row)}>
            <div className="text-[15px]">{primaryCell(row)}</div>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {secondary.map((column) => (
                <div key={column.key} className="min-w-0">
                  <dt className="text-xs text-muted">{column.header}</dt>
                  <dd className="mt-0.5 min-w-0">{column.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Pagination({ pagination, onPage, noun = 'result' }) {
  const { page, limit, total, totalPages } = pagination;
  if (total === 0) return null;
  const first = (page - 1) * limit + 1;
  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-muted"
    >
      <p>
        {first}–{Math.min(page * limit, total)} of {total} {noun}
        {total === 1 ? '' : 's'}
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {totalPages}
          </span>
          <Button size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
            Next
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      )}
    </nav>
  );
}
