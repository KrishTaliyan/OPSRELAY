import { ArrowRightLeft, CircleCheck, Hourglass, Inbox, Siren, UserX } from 'lucide-react';
import { Link } from 'react-router';
import { CountUp } from '../../components/ui/CountUp.jsx';
import { plural } from '../../utils/format.js';

const TONE = {
  accent: 'bg-accent/14 text-accent',
  crit: 'bg-crit/14 text-crit',
  warn: 'bg-warn/16 text-warn',
  ok: 'bg-ok/14 text-ok',
  relay: 'bg-relay/14 text-relay',
};

/** `share` draws the figure as a part of `share.of`. */
const Kpi = ({ icon: Icon, tone, label, value, detail, to, share }) => (
  <Link to={to} className="card card-link flex min-w-0 flex-col p-5">
    <span className="flex items-start justify-between gap-2">
      <span className="font-display text-[40px] leading-none font-semibold tracking-tight text-ink">
        <CountUp value={value} />
      </span>
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${TONE[tone]}`} aria-hidden>
        <Icon className="size-5" />
      </span>
    </span>
    <span className="mt-3 font-medium text-ink">{label}</span>
    <span className="mt-0.5 text-[13px] text-muted">{detail}</span>
    {share && (
      <span className="mt-3 h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden>
        <span
          className={`block h-full origin-left animate-grow rounded-full ${tone === 'crit' ? 'bg-crit' : 'bg-warn'}`}
          style={{ width: `${share.of ? (value / share.of) * 100 : 0}%` }}
        />
      </span>
    )}
  </Link>
);

const Active = ({ kpis }) => (
  <Kpi
    icon={Siren}
    tone="crit"
    label="Active incidents"
    value={kpis.activeIncidents}
    detail={`${kpis.criticalIncidents} critical`}
    to="/incidents?status=ACTIVE"
  />
);
const Unowned = ({ kpis }) => (
  <Kpi
    icon={UserX}
    tone="warn"
    label="Without an owner"
    value={kpis.unassignedIncidents}
    detail={`of ${kpis.activeIncidents} active`}
    share={{ of: kpis.activeIncidents }}
    to="/incidents?status=ACTIVE&assigneeId=unassigned"
  />
);
const Breaches = ({ kpis }) => (
  <Kpi
    icon={Hourglass}
    tone="crit"
    label="Past deadline"
    value={kpis.slaBreaches}
    detail={`of ${kpis.activeIncidents} active`}
    share={{ of: kpis.activeIncidents }}
    to="/incidents?status=ACTIVE&sla=BREACHED"
  />
);
const PendingHandoffs = ({ kpis }) => (
  <Kpi
    icon={ArrowRightLeft}
    tone="accent"
    label="Pending handoffs"
    value={kpis.pendingHandoffs}
    detail={plural(kpis.openActionItems, 'open action')}
    to="/handoffs?status=PUBLISHED"
  />
);

/** What an engineer can act on. */
export const ShiftKpis = ({ kpis }) => (
  <div className="stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
    <Active kpis={kpis} />
    <Unowned kpis={kpis} />
    <Breaches kpis={kpis} />
    <PendingHandoffs kpis={kpis} />
  </div>
);

/** The whole team at a glance. */
export const TeamKpis = ({ kpis }) => (
  <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
    <Active kpis={kpis} />
    <Unowned kpis={kpis} />
    <Breaches kpis={kpis} />
    <Kpi
      icon={CircleCheck}
      tone="ok"
      label="Resolved incidents"
      value={kpis.resolvedIncidents}
      detail="All time"
      to="/incidents?status=RESOLVED"
    />
    <PendingHandoffs kpis={kpis} />
    <Kpi
      icon={Inbox}
      tone="relay"
      label="Waiting for you"
      value={kpis.incomingUnacknowledged}
      detail="Handoffs to acknowledge"
      to="/handoffs/incoming"
    />
  </div>
);
