import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut } from 'lucide-react';
import { useLogout } from '../../features/auth/api.js';
import { useToast } from '../feedback/Toast.jsx';
import { ROLE } from '../../lib/options.js';
import { Avatar } from '../ui/Avatar.jsx';

export function UserMenu({ user }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const logout = useLogout();
  const toast = useToast();

  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointer = (event) => !containerRef.current.contains(event.target) && setIsOpen(false);
    const onKey = (event) => event.key === 'Escape' && setIsOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={`Account menu for ${user.name}`}
        onClick={() => setIsOpen((open) => !open)}
        className="flex items-center gap-2.5 rounded-md px-2 py-1 text-left hover:bg-raised"
      >
        <Avatar name={user.name} />
        <span className="hidden sm:block">
          <span className="block leading-tight font-medium text-ink">{user.name}</span>
          <span className="block text-xs leading-tight text-muted">{ROLE[user.role]}</span>
        </span>
        <ChevronDown className="size-4 text-muted" aria-hidden />
      </button>
      {isOpen && (
        <div className="absolute right-0 z-30 mt-1.5 w-60 rounded-lg border border-line-strong bg-raised p-1.5 shadow-xl shadow-black/40">
          <div className="border-b border-line-strong px-2.5 pt-1 pb-2.5">
            <p className="font-medium text-ink">{user.name}</p>
            <p className="truncate text-[13px] text-muted">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => logout.mutate(undefined, { onError: (error) => toast.error(error.message) })}
            disabled={logout.isPending}
            className="mt-1.5 flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-surface hover:text-ink"
          >
            <LogOut className="size-4" aria-hidden />
            {logout.isPending ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      )}
    </div>
  );
}
