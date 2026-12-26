import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router';
import { Panel } from '../../components/ui/Panel.jsx';
import { INCIDENT_STATUS, SEVERITY } from '../../lib/options.js';
import { plural } from '../../utils/format.js';

const SERIES = [
  { key: 'created', label: 'Reported', color: 'var(--color-series-created)' },
  { key: 'resolved', label: 'Resolved', color: 'var(--color-series-resolved)' },
];

const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
// Dates are calendar days (YYYY-MM-DD), so they are formatted without a time zone shift.
const formatDay = (date) => shortDate.format(new Date(`${date}T00:00:00Z`));

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line-strong bg-raised px-3 py-2 shadow-lg shadow-black/40">
      <p className="mb-1 font-medium text-ink">{formatDay(label)}</p>
      {SERIES.map(({ key, label: name, color }) => (
        <p key={key} className="flex items-center gap-2 text-[13px]">
          <span className="size-2 rounded-sm" style={{ background: color }} aria-hidden />
          {name}
          <span className="ml-auto pl-4 font-medium text-ink">{payload[0].payload[key]}</span>
        </p>
      ))}
    </div>
  );
}

export function TrendChart({ data, days, onDaysChange }) {
  const total = (key) => data.reduce((sum, day) => sum + day[key], 0);
  const summary = `${plural(total('created'), 'incident')} reported and ${total('resolved')} resolved in the last ${days} days`;
  const axis = { stroke: 'none', tick: { fill: 'var(--color-muted)', fontSize: 12 } };

  return (
    <Panel
      title="Incidents per day"
      className="lg:col-span-2 xl:col-span-1"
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
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: -28 }} barGap={2} maxBarSize={18}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis dataKey="date" tickFormatter={formatDay} minTickGap={20} tickMargin={8} {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip content={<TrendTooltip />} cursor={{ fill: 'var(--color-raised)', opacity: 0.6 }} />
            {SERIES.map(({ key, color }) => (
              <Bar key={key} dataKey={key} fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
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
                className="block h-full rounded-r"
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

export const SeverityChart = ({ data }) => (
  <Panel title="Active incidents by severity">
    <Distribution
      rows={data}
      labels={SEVERITY}
      colorOf={(key) => SEVERITY_COLOR[key]}
      hrefOf={(key) => `/incidents?status=ACTIVE&severity=${key}`}
    />
  </Panel>
);

export const StatusChart = ({ data }) => (
  <Panel title="All incidents by status">
    <Distribution
      rows={data}
      labels={INCIDENT_STATUS}
      colorOf={() => 'var(--color-series-created)'}
      hrefOf={(key) => `/incidents?status=${key}`}
    />
  </Panel>
);
