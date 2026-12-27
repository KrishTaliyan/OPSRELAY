import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { flushSync } from 'react-dom';
import { IconButton } from '../ui/Button.jsx';

const root = document.documentElement;

/** Switches between light and dark. public/theme.js applies the saved choice before the first paint. */
export function ThemeToggle() {
  const [theme, setTheme] = useState(() => root.dataset.theme ?? 'dark');
  const next = theme === 'dark' ? 'light' : 'dark';

  const toggle = (event) => {
    const apply = () => {
      root.dataset.theme = next;
      flushSync(() => setTheme(next));
    };
    localStorage.setItem('opsrelay.theme', next);

    // The new theme opens from the button, in browsers that can and for people who like motion.
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply();
      return;
    }
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    root.style.setProperty('--reveal-x', `${left + width / 2}px`);
    root.style.setProperty('--reveal-y', `${top + height / 2}px`);
    root.classList.add('is-switching-theme');
    document.startViewTransition(apply).finished.finally(() => root.classList.remove('is-switching-theme'));
  };

  return <IconButton icon={theme === 'dark' ? Sun : Moon} label={`Switch to the ${next} theme`} onClick={toggle} />;
}
