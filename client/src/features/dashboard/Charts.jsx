import { lazy, Suspense } from 'react';
import { ChartColumn, ListFilter, Siren } from 'lucide-react';
import { Link } from 'react-router';
import { Panel } from '../../components/ui/Panel.jsx';
import { INCIDENT_STATUS, SEVERITY } from '../../lib/options.js';
import { plural } from '../../utils/format.js';
import { formatDay, SERIES } from './trend.js';

// The chart library is by far the largest dependency, so the rest of the page does not wait for it.
const TrendBars = lazy(() => import('./TrendBars.jsx'));

export function TrendChart({ data, days, onDaysChange, className = 'lg:col-span-2 xl:col-span-1' }) {
  const total = (key) => data.reduce((sum, day) => sum + day[key], 0);
  const summary = `${plural(total('created'), 'incident')} reported and ${total('resolved')} resolved in the last ${days} days`;

  return (
    <Panel
      icon={ChartColumn}
      title="Incidents per day"
      className={className}
      actions={
        <div className="flex rounded-md border border-line p-0.5" role="group" aria-label="Period">
          {[7, 30].map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={days === option}
              onClick={() => onDaysChange(option)}
              className={`rounded px-2.5 py-0.5 text-[13px] ${days === option ? 'bg-raised font-medium text-ink' : 'text-muted hover:text-ink'}`}
            >
              {option} days
            </button>
          ))}
        </div>
      }
    >
      <ul className="mb-3 flex gap-4 text-[13px]" aria-hidden>
        {SERIES.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: color }} />
            {label}
          </li>
        ))}
      </ul>
      <div role="img" aria-label={summary} className="h-52">
        <Suspense fallback={<div className="h-full animate-pulse rounded bg-raised" />}>
          <TrendBars data={data} />
        </Suspense>
      </div>
      <details className="mt-3 text-[13px] text-muted">
        <summary className="w-fit hover:text-ink">Show as table</summary>
        <div className="mt-2 max-h-48 overflow-y-auto">
          <table className="w-full text-left">
            <thead>
              <tr>
                <th className="py-1 font-medium">Day</th>
                <th className="py-1 font-medium">Reported</th>
                <th className="py-1 font-medium">Resolved</th>
              </tr>
            </thead>
            <tbody>
              {data.map((day) => (
                <tr key={day.date} className="border-t border-line">
                  <td className="py-1">{formatDay(day.date)}</td>
                  <td className="py-1">{day.created}</td>
                  <td className="py-1">{day.resolved}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Panel>
  );
}

/** Labelled bars that double as links to the matching incident list. */
function Distribution({ rows, labels, colorOf, hrefOf }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <ul className="space-y-1">
      {rows.map(({ key, count }) => (
        <li key={key}>
          <Link to={hrefOf(key)} className="-mx-2 block rounded-md px-2 py-1.5 hover:bg-raised">
            <span className="flex justify-between">
              <span>{labels[key]}</span>
              <span className="font-medium text-ink">{count}</span>
            </span>
            <span className="mt-1.5 block h-2 rounded-r bg-raised" aria-hidden>
              <span
                className="block h-full origin-left animate-grow rounded-r"
                style={{ width: `${(count / max) * 100}%`, background: colorOf(key) }}
              />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const SEVERITY_COLOR = {
  CRITICAL: 'var(--color-crit)',
  HIGH: 'var(--color-high)',
  MEDIUM: 'var(--color-warn)',
  LOW: 'var(--color-muted)',
};

/** Shares of the active incidents. The list below it has the names and the links. */
function SeverityDonut({ rows }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const slices = rows.filter((row) => row.count > 0);
  // A small gap keeps neighbouring slices apart without relying on their colours.
  const gap = slices.length > 1 ? 1.5 : 0;
  return (
    <div className="relative mx-auto mb-4 size-40" aria-hidden>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-raised)" strokeWidth="11" />
        {slices.map(({ key, count }, index) => {
          const before = slices.slice(0, index).reduce((sum, row) => sum + row.count, 0);
          return (
            <circle
              key={key}
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke={SEVERITY_COLOR[key]}
              strokeWidth="11"
              pathLength="100"
              strokeDasharray={`${(count / total) * 100 - gap} 100`}
              strokeDashoffset={(-before / total) * 100}
              className="ring-value"
            >
              <title>{`${SEVERITY[key]}: ${count}`}</title>
            </circle>
          );
        })}
      </svg>
      <p className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-3xl font-semibold text-ink">{total}</span>
        <span className="text-xs text-muted">active</span>
      </p>
    </div>
  );
}

export const SeverityChart = ({ data }) => (
  <Panel icon={Siren} title="Active incidents by severity">
    <SeverityDonut rows={data} />
    <Distribution
      rows={data}
      labels={SEVERITY}
      colorOf={(key) => SEVERITY_COLOR[key]}
      hrefOf={(key) => `/incidents?status=ACTIVE&severity=${key}`}
    />
  </Panel>
);

export const StatusChart = ({ data }) => (
  <Panel icon={ListFilter} title="All incidents by status">
    <Distribution
      rows={data}
      labels={INCIDENT_STATUS}
      colorOf={() => 'var(--color-series-created)'}
      hrefOf={(key) => `/incidents?status=${key}`}
    />
  </Panel>
);
