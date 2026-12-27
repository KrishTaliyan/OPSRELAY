import { Panel } from '../../components/ui/Panel.jsx';
import { plural } from '../../utils/format.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const hour = (value) => `${String(value).padStart(2, '0')}:00`;
const BLOCKS = Array.from({ length: 8 }, (_, index) => [hour(index * 3), hour((index + 1) * 3)]);
/** One hue. The further from the surface colour, the more. */
const STEPS = ['bg-raised', 'bg-heat-1', 'bg-heat-2', 'bg-heat-3', 'bg-heat-4'];

const stepFor = (count, max) => (count === 0 ? 0 : Math.max(1, Math.ceil((count / max) * (STEPS.length - 1))));

/** Below this there is no pattern to speak of. */
const ENOUGH = 5;

function describeBusiest(grid, max, total) {
  if (total < ENOUGH || max < 2) return 'Not enough incidents yet to show a pattern.';
  const busiest = grid.flatMap((row, day) => row.map((count, block) => ({ count, day, block }))).filter((cell) => cell.count === max);
  if (busiest.length > 1) return `${busiest.length} times share the highest count, ${max} each.`;
  const [{ day, block }] = busiest;
  return `Busiest: ${DAYS[day]}, ${BLOCKS[block][0]} to ${BLOCKS[block][1]}, with ${max} of ${total}.`;
}

/** When incidents are reported. It is a real table, so it can be read without seeing any colour. */
export function HourGrid({ grid }) {
  const counts = grid.flat();
  const max = Math.max(...counts);
  const total = counts.reduce((sum, count) => sum + count, 0);

  return (
    <Panel title="When incidents are reported" description={describeBusiest(grid, max, total)}>
      <table className="w-full table-fixed border-separate border-spacing-0.5 text-xs">
        <caption className="sr-only">Reported incidents by weekday and time of day</caption>
        <thead>
          <tr className="text-muted">
            <th scope="col" className="w-11">
              <span className="sr-only">Day</span>
            </th>
            {BLOCKS.map(([from, to]) => (
              <th key={from} scope="col" className="pb-1 text-left font-normal">
                <span aria-hidden>{from.slice(0, 2)}</span>
                <span className="sr-only">
                  {from} to {to}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, day) => (
            <tr key={DAYS[day]}>
              <th scope="row" className="text-left font-normal text-muted">
                <span aria-hidden>{DAYS[day].slice(0, 3)}</span>
                <span className="sr-only">{DAYS[day]}</span>
              </th>
              {row.map((count, block) => (
                <td key={BLOCKS[block][0]} className="group relative p-0">
                  <div className={`h-7 rounded-sm ${STEPS[stepFor(count, max)]} group-hover:ring-2 group-hover:ring-ink`}>
                    <span className="sr-only">{count}</span>
                  </div>
                  <div
                    aria-hidden
                    className={`pointer-events-none absolute bottom-full z-10 mb-1.5 hidden rounded-md border border-line-strong bg-raised px-2.5 py-1.5 whitespace-nowrap text-soft shadow-lg shadow-shade group-hover:block ${block < 4 ? 'left-0' : 'right-0'}`}
                  >
                    <span className="font-medium text-ink">{plural(count, 'incident')}</span>, {DAYS[day]}{' '}
                    {BLOCKS[block][0]}–{BLOCKS[block][1]}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted" aria-hidden>
        None
        {STEPS.map((step) => (
          <span key={step} className={`h-3 w-5 rounded-sm ${step}`} />
        ))}
        {max > 0 ? String(max) : 'More'}
      </p>
    </Panel>
  );
}
