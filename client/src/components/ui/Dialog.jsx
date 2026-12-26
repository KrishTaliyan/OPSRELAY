import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { Button, IconButton } from './Button.jsx';

/** Uses the native <dialog>, which traps focus, closes on Escape and restores focus. */
export function Dialog({ title, description, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-line-strong bg-surface p-0 text-soft shadow-2xl shadow-black/50 backdrop:bg-black/60"
    >
      <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div>
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          {description && <p className="mt-1 text-muted">{description}</p>}
        </div>
        <IconButton icon={X} label="Close" onClick={onClose} className="-mt-1 -mr-2" />
      </header>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

export const DialogActions = ({ children }) => (
  <div className="mt-6 flex flex-wrap justify-end gap-2">{children}</div>
);

export const ConfirmDialog = ({
  title,
  children,
  confirmLabel,
  variant = 'danger',
  isPending,
  onConfirm,
  onClose,
}) => (
  <Dialog title={title} onClose={onClose}>
    <div className="leading-relaxed">{children}</div>
    <DialogActions>
      <Button onClick={onClose}>Cancel</Button>
      <Button variant={variant} isLoading={isPending} onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </DialogActions>
  </Dialog>
);
