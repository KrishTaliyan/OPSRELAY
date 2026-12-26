import { Info, Pencil } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Badge, IncidentStatusBadge, SeverityBadge } from '../../components/common/Badges.jsx';
import { EmptyState, QueryState } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Facts, Panel } from '../../components/ui/Panel.jsx';
import { formatDate } from '../../utils/format.js';
import { useCan } from '../auth/useCan.js';
import { useRunbook } from './api.js';

const Bullets = ({ items }) => (
  <ul className="max-w-prose list-disc space-y-1.5 pl-5 leading-relaxed text-ink marker:text-muted">
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

const Steps = ({ items }) => (
  <ol className="max-w-prose list-decimal space-y-2 pl-5 leading-relaxed text-ink marker:font-mono marker:text-[13px] marker:text-muted">
    {items.map((item) => (
      <li key={item} className="pl-1">
        {item}
      </li>
    ))}
  </ol>
);

export function RunbookPage() {
  const { id } = useParams();
  const can = useCan();
  const query = useRunbook(id);

  return (
    <QueryState query={query}>
      {(runbook) => (
        <>
          <PageHeader
            title={runbook.title}
            crumbs={[{ label: 'Runbooks', to: '/runbooks' }]}
            description={runbook.description}
            meta={runbook.isSample && <Badge>Sample</Badge>}
            actions={
              can.administer && (
                <Button icon={Pencil} to={`/runbooks/${id}/edit`}>
                  Edit
                </Button>
              )
            }
          />
          {runbook.isSample && (
            <p className="mb-4 flex gap-2.5 text-[13px] text-muted">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              This is a sample procedure for demonstration. Adapt it to your own systems before relying on it.
            </p>
          )}
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Panel title="Symptoms">
                  <Bullets items={runbook.symptoms} />
                </Panel>
                <Panel title="Possible causes">
                  <Bullets items={runbook.possibleCauses} />
                </Panel>
              </div>
              <Panel title="Investigate">
                <Steps items={runbook.investigationSteps} />
              </Panel>
              <Panel title="Mitigate">
                <Steps items={runbook.mitigationSteps} />
              </Panel>
              <Panel title="Verify">
                <Steps items={runbook.verificationSteps} />
              </Panel>
            </div>
            <div className="space-y-4">
              <Panel title="About">
                <Facts
                  items={[
                    [
                      'Service',
                      <Link key="service" to={`/services/${runbook.service.id}`} className="link">
                        {runbook.service.name}
                      </Link>,
                    ],
                    ['Written by', runbook.createdBy?.name ?? 'Unknown'],
                    ['Updated', formatDate(runbook.updatedAt)],
                  ]}
                />
              </Panel>
              <Panel title="Recent incidents on this service" flush>
                {runbook.relatedIncidents.length === 0 ? (
                  <EmptyState title="No incidents recorded" />
                ) : (
                  <ul className="divide-y divide-line">
                    {runbook.relatedIncidents.map((incident) => (
                      <li key={incident.id} className="px-4 py-3">
                        <Link to={`/incidents/${incident.id}`} className="font-medium text-ink hover:text-accent">
                          {incident.title}
                        </Link>
                        <div className="mt-1.5 flex items-center gap-3 text-[13px]">
                          <SeverityBadge severity={incident.severity} />
                          <IncidentStatusBadge value={incident.status} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </QueryState>
  );
}
