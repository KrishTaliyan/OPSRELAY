import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  BookOpen,
  ChartNoAxesColumn,
  Inbox,
  LayoutDashboard,
  Plus,
  Search,
  ServerCog,
  Siren,
  User,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { HandoffStatusBadge, HealthBadge, IncidentStatusBadge } from '../../components/common/Badges.jsx';
import { useDebounced } from '../../hooks/useDebounced.js';
import { ROLE } from '../../lib/options.js';
import { useCan } from '../auth/useCan.js';
import { MIN_SEARCH_LENGTH, useGlobalSearch } from './api.js';

const PAGES = [
  { label: 'Overview', to: '/', icon: LayoutDashboard },
  { label: 'Incidents', to: '/incidents', icon: Siren },
  { label: 'Shift handoffs', to: '/handoffs', icon: ArrowRightLeft },
  { label: 'Insights', to: '/insights', icon: ChartNoAxesColumn },
  { label: 'Services', to: '/services', icon: ServerCog },
  { label: 'Runbooks', to: '/runbooks', icon: BookOpen },
  { label: 'Team', to: '/team', icon: Users },
];
const ACTIONS = [
  { label: 'Report incident', to: '/incidents/new', icon: Plus },
  { label: 'Prepare handoff', to: '/handoffs/new', icon: Plus },
  { label: 'Incoming handoffs', to: '/handoffs/incoming', icon: Inbox },
];

const toGroups = ({ incidents, handoffs, runbooks, services, people }) => [
  {
    title: 'Incidents',
    items: incidents.map((item) => ({
      label: item.title,
      detail: item.incidentNumber,
      to: `/incidents/${item.id}`,
      icon: Siren,
      badge: <IncidentStatusBadge value={item.status} />,
    })),
  },
  {
    title: 'Shift handoffs',
    items: handoffs.map((item) => ({
      label: item.title,
      detail: `${item.outgoingEngineer.name} to ${item.incomingEngineer.name}`,
      to: `/handoffs/${item.id}`,
      icon: ArrowRightLeft,
      badge: <HandoffStatusBadge value={item.status} />,
    })),
  },
  {
    title: 'Runbooks',
    items: runbooks.map((item) => ({
      label: item.title,
      detail: item.service?.name,
      to: `/runbooks/${item.id}`,
      icon: BookOpen,
    })),
  },
  {
    title: 'Services',
    items: services.map((item) => ({
      label: item.name,
      to: `/services/${item.id}`,
      icon: ServerCog,
      badge: <HealthBadge value={item.health} />,
    })),
  },
  {
    title: 'People',
    items: people.map((item) => ({
      label: item.name,
      detail: `${ROLE[item.role]}, active incidents`,
      to: `/incidents?status=ACTIVE&assigneeId=${item.id}`,
      icon: User,
    })),
  },
];

/** Finds any record or page from the keyboard. */
export function CommandPalette({ onClose }) {
  const navigate = useNavigate();
  const can = useCan();
  const dialogRef = useRef(null);
  const listId = useId();
  const [text, setText] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const term = text.trim();
  const settledTerm = useDebounced(term);
  const search = useGlobalSearch(settledTerm);
  const isSearching = term.length >= MIN_SEARCH_LENGTH;
  // While typing, the previous results stay on screen but cannot be opened by accident.
  const isSettled = term === settledTerm && !search.isPlaceholderData && !search.isFetching;

  const matches = ({ label }) => label.toLowerCase().includes(term.toLowerCase());
  const groups = [
    ...(isSearching && search.data ? toGroups(search.data) : []),
    { title: 'Go to', isLocal: true, items: PAGES.filter(matches) },
    { title: 'Actions', isLocal: true, items: can.operate ? ACTIONS.filter(matches) : [] },
  ].filter((group) => group.items.length > 0);
  const options = groups.flatMap((group) => group.items.map((item) => ({ ...item, isLocal: group.isLocal })));
  const active = Math.min(activeIndex, options.length - 1);
  const optionId = (index) => `${listId}-${index}`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  const open = (option) => {
    if (!option || !(option.isLocal || isSettled)) return;
    onClose();
    navigate(option.to);
  };
  const moveTo = (index) => {
    const next = (index + options.length) % options.length;
    setActiveIndex(next);
    document.getElementById(optionId(next))?.scrollIntoView?.({ block: 'nearest' });
  };
  const onKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      open(options[active]);
    } else if (options.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      moveTo(active + (event.key === 'ArrowDown' ? 1 : -1));
    }
  };

  let message = '';
  if (isSearching && search.isError) message = search.error.message;
  else if (isSearching && !search.data) message = 'Searching…';
  else if (options.length === 0) message = isSettled ? `Nothing matches “${term}”.` : 'Searching…';

  let position = -1;
  return (
    <dialog
      ref={dialogRef}
      aria-label="Search"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="mx-auto mt-[12vh] mb-auto w-[min(40rem,calc(100vw-2rem))] rounded-lg border border-line-strong bg-surface p-0 text-soft shadow-2xl shadow-black/50 backdrop:bg-black/60"
    >
      <div className="relative border-b border-line">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="text"
          role="combobox"
          aria-label="Search everything"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-activedescendant={options.length ? optionId(active) : undefined}
          autoFocus
          autoComplete="off"
          maxLength={100}
          placeholder="Search incidents, handoffs, runbooks, services and people"
          className="w-full bg-transparent py-3.5 pr-4 pl-11 text-[15px] text-ink outline-none"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <div
        id={listId}
        role="listbox"
        aria-label="Results"
        className={`max-h-[55vh] overflow-y-auto p-2 ${isSearching && !isSettled ? 'opacity-70' : ''}`}
      >
        {groups.map((group) => (
          <div key={group.title} role="group" aria-label={group.title} className="mb-1.5 last:mb-0">
            <p className="px-2.5 pt-1.5 pb-1 text-xs text-muted" aria-hidden>
              {group.title}
            </p>
            {group.items.map((item) => {
              position += 1;
              const index = position;
              const Icon = item.icon;
              return (
                <div
                  key={item.to}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === active}
                  onMouseMove={() => index !== active && setActiveIndex(index)}
                  onClick={() => open(options[index])}
                  className={`flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 ${index === active ? 'bg-raised text-ink' : ''}`}
                >
                  <Icon className="size-4 shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">
                    {item.label}
                    {item.detail && <span className="ml-2 text-[13px] text-muted">{item.detail}</span>}
                  </span>
                  {item.badge}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {message && (
        <p role="status" className="px-4 pb-4 text-muted">
          {message}
        </p>
      )}
      <p className="hidden gap-4 border-t border-line px-4 py-2 text-xs text-muted sm:flex" aria-hidden>
        <span>↑ ↓ to move</span>
        <span>Enter to open</span>
        <span>Esc to close</span>
      </p>
    </dialog>
  );
}
