import { Suspense, useEffect, useRef, useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import { Outlet, useLocation } from 'react-router';
import { useSession } from '../../features/auth/api.js';
import { useCan } from '../../features/auth/useCan.js';
import { useIncomingCount } from '../../features/handoffs/api.js';
import { SearchLauncher } from '../../features/search/SearchLauncher.jsx';
import { PageLoader } from '../feedback/States.jsx';
import { Sidebar } from '../navigation/Sidebar.jsx';
import { UserMenu } from '../navigation/UserMenu.jsx';
import { Button, IconButton } from '../ui/Button.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';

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
        className={`sticky top-0 hidden h-dvh shrink-0 p-3 pr-0 transition-[width] duration-300 md:block ${isCollapsed ? 'w-[5.5rem]' : 'w-64'}`}
      >
        <Sidebar role={user.role} isCollapsed={isCollapsed} onToggle={toggle} incomingCount={incomingCount} />
      </aside>

      <dialog
        ref={drawerRef}
        aria-label="Navigation"
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        className="m-0 h-dvh max-h-none w-72 bg-transparent p-0 text-soft backdrop:bg-black/60 md:hidden"
      >
        <Sidebar role={user.role} onNavigate={() => drawerRef.current.close()} incomingCount={incomingCount} />
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-3 z-20 mx-3 mt-3 flex h-16 items-center gap-3 rounded-3xl px-3 sm:px-4 lg:mx-6">
          <IconButton
            icon={Menu}
            label="Open navigation"
            className="md:hidden"
            onClick={() => drawerRef.current.showModal()}
          />
          <SearchLauncher />
          <div className="ml-auto flex items-center gap-2">
            {/* The incident list has its own, more prominent button. */}
            {can.operate && !['/incidents', '/incidents/new'].includes(pathname) && (
              <Button size="sm" icon={Plus} to="/incidents/new">
                Report incident
              </Button>
            )}
            <ThemeToggle />
            <UserMenu user={user} />
          </div>
        </header>
        <main
          ref={mainRef}
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 outline-none lg:px-8"
        >
          <Suspense fallback={<PageLoader />}>
            {/* The key replays the entrance on every page. Filters change the address but not the path. */}
            <div key={pathname} className="stagger">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
