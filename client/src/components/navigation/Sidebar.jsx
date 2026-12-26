import {
  ArrowRightLeft,
  BookOpen,
  ChartNoAxesColumn,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  ServerCog,
  Siren,
  Users,
} from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { BrandMark } from '../layout/Brand.jsx';

const LINKS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/incidents', label: 'Incidents', icon: Siren },
  { to: '/handoffs', label: 'Shift Handoffs', icon: ArrowRightLeft },
  { to: '/insights', label: 'Insights', icon: ChartNoAxesColumn },
  { to: '/services', label: 'Services', icon: ServerCog },
  { to: '/runbooks', label: 'Runbooks', icon: BookOpen },
  { to: '/team', label: 'Team', icon: Users },
];

/** `isCollapsed` shows icons only. The mobile drawer never collapses. */
export function Sidebar({ isCollapsed = false, onToggle, onNavigate, incomingCount = 0 }) {
  return (
    <div className="flex h-full flex-col bg-rail">
      <Link
        to="/"
        onClick={onNavigate}
        className={`flex h-14 items-center gap-2.5 border-b border-line text-ink ${isCollapsed ? 'justify-center' : 'px-4'}`}
      >
        <BrandMark />
        <span className={isCollapsed ? 'sr-only' : 'text-base font-semibold tracking-tight'}>OpsRelay</span>
      </Link>

      <nav aria-label="Main" className="flex-1 space-y-0.5 p-2.5">
        {LINKS.map(({ to, label, icon: Icon, end }) => {
          const badge = to === '/handoffs' && incomingCount > 0 ? incomingCount : null;
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onNavigate}
              title={isCollapsed ? label : undefined}
              className={({ isActive }) =>
                `relative flex h-9 items-center gap-3 rounded-md font-medium transition-colors ${
                  isCollapsed ? 'justify-center' : 'px-3'
                } ${isActive ? 'bg-raised text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink'}`
              }
            >
              <Icon className="size-[18px] shrink-0" aria-hidden />
              <span className={isCollapsed ? 'sr-only' : 'flex-1'}>{label}</span>
              {badge && (
                <span
                  className={`rounded-full bg-warn text-center text-[11px] leading-[18px] font-semibold text-canvas ${
                    isCollapsed ? 'absolute top-0 right-1 size-[18px]' : 'min-w-[18px] px-1'
                  }`}
                >
                  {badge}
                  <span className="sr-only"> waiting for you</span>
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`flex h-11 items-center gap-3 border-t border-line text-muted hover:text-ink ${isCollapsed ? 'justify-center' : 'px-5'}`}
        >
          {isCollapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
          {!isCollapsed && 'Collapse'}
        </button>
      )}
    </div>
  );
}
