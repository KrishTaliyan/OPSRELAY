import { useEffect, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button } from '../ui/Button.jsx';

/** Reports the text after a short pause, so typing does not send a request per keystroke. */
export function SearchInput({ value, onChange, placeholder = 'Search', label = placeholder }) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  // Follow outside changes, such as "Reset filters" or the back button.
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }

  useEffect(() => {
    if (text === value) return undefined;
    const timer = setTimeout(() => onChange(text), 300);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);

  return (
    <div className="relative min-w-0 flex-1 basis-56">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
        aria-hidden
      />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        className="control pl-9"
        maxLength={100}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </div>
  );
}

export const FilterSelect = ({ label, value, onChange, options }) => (
  <select
    aria-label={label}
    className={`control w-auto max-w-full min-w-0 flex-1 basis-36 sm:flex-none ${value ? 'border-accent/60' : ''}`}
    value={value}
    onChange={(event) => onChange(event.target.value)}
  >
    <option value="">{label}: any</option>
    {options.map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ))}
  </select>
);

export const FilterBar = ({ children, activeCount, onReset }) => (
  <div className="flex flex-wrap items-center gap-2 border-b border-line p-3" role="search">
    {children}
    {activeCount > 0 && (
      <Button variant="ghost" size="sm" icon={RotateCcw} onClick={onReset}>
        Reset filters
      </Button>
    )}
  </div>
);
