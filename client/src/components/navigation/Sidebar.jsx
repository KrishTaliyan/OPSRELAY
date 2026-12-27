import { useEffect, useRef } from 'react';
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
import { Link, NavLink, useLocation } from 'react-router';
import { BrandMark } from '../layout/Brand.jsx';

const GROUPS = [
  {
    title: 'Work',
    links: [
      {
        to: '/',
        label: 'Overview',
        icon: LayoutDashboard,
        end: true,
        labels: { ENGINEER: 'My shift', VIEWER: 'Status' },
      },
      { to: '/incidents', label: 'Incidents', icon: Siren },
      { to: '/handoffs', label: 'Shift Handoffs', icon: ArrowRightLeft },
    ],
  },
  {
    title: 'Knowledge',
    links: [
      { to: '/insights', label: 'Insights', icon: ChartNoAxesColumn },
      { to: '/services', label: 'Services', icon: ServerCog },
      { to: '/runbooks', label: 'Runbooks', icon: BookOpen },
      { to: '/team', label: 'Team', icon: Users },
    ],
  },
];

/** `isCollapsed` shows icons only. The mobile drawer never collapses. */
export function Sidebar({ role, isCollapsed = false, onToggle, onNavigate, incomingCount = 0 }) {
  const { pathname } = useLocation();
  const navRef = useRef(null);
  const markerRef = useRef(null);

  // One marker slides to the current page, instead of a highlight that jumps.
  useEffect(() => {
    const active = navRef.current.querySelector('[aria-current="page"]');
    markerRef.current.style.opacity = active ? 1 : 0;
    if (active) markerRef.current.style.transform = `translateY(${active.offsetTop}px)`;
  }, [pathname, isCollapsed]);

  return (
    <div className="glass flex h-full flex-col overflow-hidden rounded-3xl text-soft">
      <Link
        to="/"
        onClick={onNavigate}
        className={`flex h-16 items-center gap-3 text-ink ${isCollapsed ? 'justify-center' : 'px-5'}`}
      >
        <BrandMark />
        <span className={isCollapsed ? 'sr-only' : 'font-display text-lg font-semibold tracking-tight'}>OpsRelay</span>
      </Link>

      <nav ref={navRef} aria-label="Main" className="relative flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <span
          ref={markerRef}
          aria-hidden
          className="absolute inset-x-3 top-0 h-11 rounded-2xl bg-linear-to-r from-accent to-relay opacity-0 shadow-lg shadow-accent/40 transition duration-500 ease-[cubic-bezier(0.3,1.4,0.5,1)]"
        />
        {GROUPS.map(({ title, links }) => (
          <div key={title}>
            <p className={isCollapsed ? 'sr-only' : 'mb-2 px-3 text-xs text-muted'}>{title}</p>
            <div className="space-y-1">
              {links.map(({ to, icon: Icon, end, labels, label: name }) => {
                const label = labels?.[role] ?? name;
                const badge = to === '/handoffs' && incomingCount > 0 ? incomingCount : null;
                return (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={onNavigate}
                    title={isCollapsed ? label : undefined}
                    className={({ isActive }) =>
                      `group relative z-10 flex h-11 items-center gap-3 rounded-2xl text-[15px] font-medium transition duration-200 ${
                        isCollapsed ? 'justify-center' : 'px-3'
                      } ${
                        isActive
                          ? 'text-canvas'
                          : 'text-soft hover:translate-x-1 hover:bg-raised/60 hover:text-ink'
                      }`
                    }
                  >
                    <Icon className="size-5 shrink-0 transition-transform duration-300 group-hover:scale-120 group-hover:-rotate-6" aria-hidden />
                    <span className={isCollapsed ? 'sr-only' : 'flex-1'}>{label}</span>
                    {badge && (
                      <span
                        className={`rounded-full bg-warn text-center text-[11px] leading-5 font-semibold text-canvas ${
                          isCollapsed ? 'absolute top-0 right-0 size-5' : 'min-w-5 px-1.5'
                        }`}
                      >
                        {badge}
                        <span className="sr-only"> waiting for you</span>
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`m-3 flex h-10 items-center gap-3 rounded-xl text-muted transition-colors hover:bg-raised hover:text-ink ${isCollapsed ? 'justify-center' : 'px-3'}`}
        >
          {isCollapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          {!isCollapsed && 'Collapse'}
        </button>
      )}
    </div>
  );
}
