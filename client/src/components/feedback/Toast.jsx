import { createContext, use, useCallback, useMemo, useState } from 'react';
import { CircleCheck, CircleX, X } from 'lucide-react';

const ToastContext = createContext(null);
const DURATION = { success: 4500, error: 8000 };
let lastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);

  const toast = useMemo(() => {
    const show = (kind) => (message) => {
      lastId += 1;
      const id = lastId;
      setToasts((current) => [...current.slice(-3), { id, kind, message }]);
      setTimeout(() => dismiss(id), DURATION[kind]);
    };
    return { success: show('success'), error: show('error') };
  }, [dismiss]);

  return (
    <ToastContext value={toast}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2"
      >
        {toasts.map(({ id, kind, message }) => {
          const Icon = kind === 'error' ? CircleX : CircleCheck;
          return (
            <div
              key={id}
              role={kind === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-line-strong bg-raised p-3 text-ink shadow-xl shadow-black/40"
            >
              <Icon
                className={`mt-0.5 size-4 shrink-0 ${kind === 'error' ? 'text-crit' : 'text-ok'}`}
                aria-hidden
              />
              <p className="flex-1 leading-snug">{message}</p>
              <button
                type="button"
                aria-label="Dismiss"
                className="text-muted hover:text-ink"
                onClick={() => dismiss(id)}
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}

export const useToast = () => use(ToastContext);
