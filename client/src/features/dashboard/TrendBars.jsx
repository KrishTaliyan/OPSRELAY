import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDay, SERIES } from './trend.js';

const isStill = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const AXIS = { stroke: 'none', tick: { fill: 'var(--color-muted)', fontSize: 12 } };

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line-strong bg-raised px-3 py-2 shadow-lg shadow-shade">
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

/** A default export, because React.lazy needs one. */
export default function TrendBars({ data }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: -28 }} barGap={2} maxBarSize={18}>
        <CartesianGrid vertical={false} stroke="var(--color-line)" />
        <XAxis dataKey="date" tickFormatter={formatDay} minTickGap={20} tickMargin={8} {...AXIS} />
        <YAxis allowDecimals={false} {...AXIS} />
        <Tooltip content={<TrendTooltip />} cursor={{ fill: 'var(--color-raised)', opacity: 0.6 }} />
        {SERIES.map(({ key, color }) => (
          <Bar key={key} dataKey={key} fill={color} radius={[3, 3, 0, 0]} isAnimationActive={!isStill} animationDuration={900} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
