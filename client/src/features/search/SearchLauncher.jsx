import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { CommandPalette } from './CommandPalette.jsx';

const isMac = /mac|iphone|ipad/i.test(navigator.userAgent);

/** The search button in the header, and its Ctrl+K shortcut. */
export function SearchLauncher() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const onKey = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      // Never cover a dialog in which someone may be halfway through a change.
      if (!document.querySelector('dialog[open]')) setIsOpen(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        aria-label="Search"
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        onClick={() => setIsOpen(true)}
        className="flex h-8 items-center gap-2.5 rounded-md border border-line bg-canvas px-2.5 text-[13px] text-muted transition-colors hover:border-line-strong hover:text-ink sm:w-64"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="hidden flex-1 text-left sm:block">Search everything</span>
        <kbd className="hidden rounded border border-line-strong px-1.5 font-sans text-[11px] sm:block">
          {isMac ? '⌘ K' : 'Ctrl K'}
        </kbd>
      </button>
      {isOpen && <CommandPalette onClose={() => setIsOpen(false)} />}
    </>
  );
}
