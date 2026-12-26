import { CircleCheckBig, CircleQuestionMark } from 'lucide-react';
import { Link } from 'react-router';
import { Panel } from '../../components/ui/Panel.jsx';

function Meter({ passed, total }) {
  const isComplete = passed === total;
  return (
    <div className="flex items-center gap-3">
      <div className={`h-1.5 flex-1 overflow-hidden rounded-full ${isComplete ? 'bg-ok/20' : 'bg-warn/20'}`} aria-hidden>
        <div
          className={`h-full rounded-full ${isComplete ? 'bg-ok' : 'bg-warn'}`}
          style={{ width: `${(passed / total) * 100}%` }}
        />
      </div>
      <p className="text-[13px] whitespace-nowrap text-ink">
        {passed} of {total} answered
      </p>
    </div>
  );
}

/**
 * What the next engineer would still have to ask. `renderAction` can offer a fix for a gap while
 * the handoff is being written.
 */
export function ContinuityPanel({ continuity, title = 'Continuity check', description, renderAction }) {
  const { passed, total, gaps } = continuity;
  return (
    <Panel title={title} description={description}>
      <Meter passed={passed} total={total} />
      {gaps.length === 0 ? (
        <p className="mt-3 flex items-center gap-2 text-ink">
          <CircleCheckBig className="size-4 shrink-0 text-ok" aria-hidden />
          No open questions.
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5" aria-label="Open questions">
          {gaps.map((gap) => (
            <li key={`${gap.code}-${gap.incidentId}`} className="flex items-start gap-2.5">
              <CircleQuestionMark className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
              <p className="min-w-0 flex-1">
                {gap.incidentId && (
                  <>
                    <Link to={`/incidents/${gap.incidentId}`} className="link font-mono text-[13px]">
                      {gap.incidentNumber}
                    </Link>{' '}
                  </>
                )}
                {gap.message}
              </p>
              {renderAction?.(gap)}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
