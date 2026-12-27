import { ArrowRightLeft, BookOpen, ChartNoAxesColumn, LayoutDashboard, ServerCog, Siren } from 'lucide-react';
import { Badge, SeverityBadge } from '../../components/common/Badges.jsx';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { StillRing } from './StillRing.jsx';

const NAV = [LayoutDashboard, Siren, ArrowRightLeft, ChartNoAxesColumn, ServerCog, BookOpen];
const FIGURES = [
  ['6', 'Active incidents', 'bg-crit'],
  ['1', 'Without an owner', 'bg-warn'],
  ['2', 'Past deadline', 'bg-crit'],
  ['1', 'Pending handoffs', 'bg-accent'],
];
const ROWS = [
  ['Connection pool exhausted', 'Database Cluster', 'HIGH', 'crit', 'Breached', 'Daniel Okafor'],
  ['Elevated 504 responses', 'API Gateway', 'HIGH', 'warn', 'At risk', 'Maya Chen'],
  ['SMS codes arriving late', 'Notifications', 'MEDIUM', 'ok', 'On track', 'Maya Chen'],
];

/** A picture of the app, drawn with its own parts so that it follows the theme. */
export const AppPreview = () => (
  <figure>
    <div
      role="img"
      aria-label="The engineer's home page: the next deadline with a countdown, key figures and the open incidents."
      className="glass lit-edge relative flex overflow-hidden rounded-[2rem] text-left"
    >
      <div className="hidden w-16 border-r border-line shrink-0 flex-col items-center gap-2 py-5 sm:flex">
        {NAV.map((Icon, index) => (
          <span
            key={index}
            className={`flex size-10 items-center justify-center rounded-xl ${index === 0 ? 'bg-linear-to-br from-accent to-relay text-canvas' : 'text-soft'}`}
          >
            <Icon className="size-5" />
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1 space-y-4 p-4 sm:p-6">
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <div className="on-deep flex items-center gap-6 rounded-2xl p-5 sm:p-6">
            <StillRing share={64} label="19m 12s" detail="left" className="size-24 text-warn sm:size-32" />
            <div className="min-w-0">
              <p className="text-sm text-accent">Your next deadline</p>
              <p className="mt-1 font-display text-lg leading-tight font-semibold text-ink sm:text-2xl">
                Checkout payments stuck
              </p>
              <p className="mt-3">
                <SeverityBadge severity="CRITICAL" />
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {FIGURES.map(([value, label, color]) => (
              <div key={label} className="card p-3.5">
                <p className="flex items-center justify-between font-display text-2xl leading-none font-semibold text-ink">
                  {value}
                  <span className={`size-2.5 rounded-full ${color}`} />
                </p>
                <p className="mt-2 text-xs text-muted">{label}</p>
              </div>
            ))}
          </div>
        </div>
        <ul className="card divide-y divide-line">
          {ROWS.map(([title, service, severity, tone, sla, person]) => (
            <li key={title} className="flex items-center gap-4 px-4 py-3">
              <Avatar name={person} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{title}</span>
                <span className="block text-xs text-muted">{service}</span>
              </span>
              <span className="hidden w-24 md:block">
                <SeverityBadge severity={severity} />
              </span>
              <span className="w-24 text-right">
                <Badge tone={tone}>{sla}</Badge>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
    <figcaption className="mt-3 text-center text-[13px] text-muted">An engineer’s home page, with sample data</figcaption>
  </figure>
);
