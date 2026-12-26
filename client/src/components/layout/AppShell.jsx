import { Suspense, useEffect, useRef, useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import { Outlet, useLocation } from 'react-router';
import { useSession } from '../../features/auth/api.js';
import { useCan } from '../../features/auth/useCan.js';
import { useIncomingCount } from '../../features/handoffs/api.js';
import { PageLoader } from '../feedback/States.jsx';
import { Sidebar } from '../navigation/Sidebar.jsx';
import { UserMenu } from '../navigation/UserMenu.jsx';
import { Button, IconButton } from '../ui/Button.jsx';

const COLLAPSED_KEY = 'opsrelay.sidebar-collapsed';

export function AppShell() {
  const { data: user } = useSession();
  const can = useCan();
  const { data: incomingCount } = useIncomingCount();
  const { pathname } = useLocation();
  const drawerRef = useRef(null);
  const mainRef = useRef(null);
  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === 'true');

  const toggle = () => {
    localStorage.setItem(COLLAPSED_KEY, String(!isCollapsed));
    setIsCollapsed(!isCollapsed);
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    drawerRef.current?.close();
  }, [pathname]);

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current.focus();
        }}
        className="sr-only z-50 rounded bg-accent px-3 py-2 font-medium text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 border-r border-line transition-[width] md:block ${isCollapsed ? 'w-16' : 'w-56'}`}
      >
        <Sidebar isCollapsed={isCollapsed} onToggle={toggle} incomingCount={incomingCount} />
      </aside>

      <dialog
        ref={drawerRef}
        aria-label="Navigation"
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        className="m-0 h-dvh max-h-none w-64 border-r border-line bg-rail p-0 text-soft backdrop:bg-black/60 md:hidden"
      >
        <Sidebar onNavigate={() => drawerRef.current.close()} incomingCount={incomingCount} />
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-rail px-4 lg:px-6">
          <IconButton
            icon={Menu}
            label="Open navigation"
            className="md:hidden"
            onClick={() => drawerRef.current.showModal()}
          />
          <p className="hidden truncate text-[13px] text-muted lg:block">
            Every incident has an owner. Every handoff has context.
          </p>
          <div className="ml-auto flex items-center gap-2">
            {/* The incident list has its own, more prominent button. */}
            {can.operate && !['/incidents', '/incidents/new'].includes(pathname) && (
              <Button size="sm" icon={Plus} to="/incidents/new">
                Report incident
              </Button>
            )}
            <UserMenu user={user} />
          </div>
        </header>
        <main
          ref={mainRef}
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 outline-none lg:px-6"
        >
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
