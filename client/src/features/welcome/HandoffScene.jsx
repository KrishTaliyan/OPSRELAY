import { CircleCheck } from 'lucide-react';
import { Avatar } from '../../components/ui/Avatar.jsx';

const Lane = ({ shift, name, className }) => (
  <div className={`card p-3 ${className}`}>
    <div className="flex items-center gap-2.5">
      <Avatar name={name} />
      <div className="min-w-0 leading-tight">
        <p className="truncate font-semibold text-ink">{name}</p>
        <p className="text-xs text-muted">{shift}</p>
      </div>
    </div>
  </div>
);

/** What the product does, in one picture. The movement is described in styles/index.css. */
export const HandoffScene = () => (
  <div
    role="img"
    aria-label="An incident moves from Maya on the day shift to Daniel on the night shift, who acknowledges it and becomes its owner."
    className="relative grid h-80 grid-cols-2 gap-4"
  >
    <Lane shift="Day shift" name="Maya Chen" className="lane-from" />
    <Lane shift="Night shift" name="Daniel Okafor" className="lane-to" />

    <div className="baton absolute top-[4.25rem] left-3 w-[calc(50%-2rem)] rounded-2xl border border-accent bg-raised/70 p-3 shadow-xl shadow-accent/25 backdrop-blur-md">
      <p className="text-xs font-semibold text-crit">Critical</p>
      <p className="mt-1 leading-snug font-semibold text-ink">Checkout payments stuck</p>
      <dl className="mt-3 space-y-2 text-xs leading-snug">
        <div>
          <dt className="text-muted">Ruled out</dt>
          <dd className="text-soft">The payment provider</dd>
        </div>
        <div>
          <dt className="text-muted">Next step</dt>
          <dd className="text-soft">Restart the queue workers</dd>
        </div>
      </dl>
    </div>

    <p className="stamp absolute right-3 bottom-4 flex w-[calc(50%-2rem)] items-center gap-1.5 text-[13px] font-semibold text-ok">
      <CircleCheck className="size-4 shrink-0" aria-hidden />
      Acknowledged
    </p>
  </div>
);
