import { useState } from 'react';
import { Archive, ArchiveRestore, Pencil } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Badge, HealthBadge } from '../../components/common/Badges.jsx';
import { DataTable } from '../../components/common/DataTable.jsx';
import { incidentColumns } from '../../components/common/incidentColumns.jsx';
import { EmptyState, QueryState } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Person } from '../../components/ui/Avatar.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../components/ui/Dialog.jsx';
import { Facts, Panel } from '../../components/ui/Panel.jsx';
import { formatDate } from '../../utils/format.js';
import { useCan } from '../auth/useCan.js';
import { useRetireService, useSaveService, useService } from './api.js';
import { ServiceFormDialog } from './ServiceFormDialog.jsx';
import { HealthExplanation } from './ServicesPage.jsx';

const { title, severity, status, sla, assignee, resolved } = incidentColumns;
const ACTIVE_COLUMNS = [title, severity, status, sla, assignee];
const RESOLVED_COLUMNS = [title, severity, sla, resolved];
const incidentHref = (row) => `/incidents/${row.id}`;

export function ServicePage() {
  const { id } = useParams();
  const service = useService(id);
  return <QueryState query={service}>{(data) => <ServiceDetails service={data} />}</QueryState>;
}

function ServiceDetails({ service }) {
  const can = useCan();
  const [dialog, setDialog] = useState(null);
  const closeDialog = () => setDialog(null);
  const retire = useRetireService(service.id, { onSuccess: closeDialog, onError: closeDialog });
  const restore = useSaveService(service.id, { success: `${service.name} is back in use.` });

  return (
    <>
      <PageHeader
        title={service.name}
        crumbs={[{ label: 'Services', to: '/services' }]}
        description={service.description}
        meta={service.isActive ? <HealthBadge value={service.health} /> : <Badge>Retired</Badge>}
        actions={
          can.administer && (
            <>
              {service.isActive ? (
                <Button variant="ghost" icon={Archive} onClick={() => setDialog('retire')}>
                  Retire
                </Button>
              ) : (
                <Button
                  icon={ArchiveRestore}
                  isLoading={restore.isPending}
                  onClick={() => restore.mutate({ isActive: true })}
                >
                  Restore
                </Button>
              )}
              <Button icon={Pencil} onClick={() => setDialog('edit')}>
                Edit
              </Button>
            </>
          )
        }
      />
      <div className="grid items-start gap-4 min-[1400px]:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <Panel title={`Active incidents (${service.activeIncidentCount})`} flush>
            {service.activeIncidents.length === 0 ? (
              <EmptyState title="No active incidents">This service has no recorded problems right now.</EmptyState>
            ) : (
              <DataTable
                caption="Active incidents"
                columns={ACTIVE_COLUMNS}
                rows={service.activeIncidents}
                getHref={incidentHref}
              />
            )}
          </Panel>
          <Panel title="Recently resolved" flush>
            {service.recentResolvedIncidents.length === 0 ? (
              <EmptyState title="Nothing resolved yet" />
            ) : (
              <DataTable
                caption="Recently resolved incidents"
                columns={RESOLVED_COLUMNS}
                rows={service.recentResolvedIncidents}
                getHref={incidentHref}
              />
            )}
          </Panel>
          {service.totalIncidentCount > 0 && (
            <Link to={`/incidents?serviceId=${service.id}`} className="link">
              View the full incident history ({service.totalIncidentCount})
            </Link>
          )}
        </div>
        <div className="space-y-4">
          <Panel title="About">
            <Facts
              items={[
                ['Owner', <Person key="owner" person={service.owner} fallback="No owner" />],
                ['Slug', <span key="slug" className="font-mono text-[13px]">{service.slug}</span>],
                ['Added', formatDate(service.createdAt)],
                ['Updated', formatDate(service.updatedAt)],
              ]}
            />
          </Panel>
          <Panel title="Runbooks" flush>
            {service.runbooks.length === 0 ? (
              <EmptyState title="No runbooks yet" />
            ) : (
              <ul className="divide-y divide-line">
                {service.runbooks.map((runbook) => (
                  <li key={runbook.id} className="px-4 py-3">
                    <Link to={`/runbooks/${runbook.id}`} className="font-medium text-ink hover:text-accent">
                      {runbook.title}
                    </Link>
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{runbook.description}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <HealthExplanation />
        </div>
      </div>

      {dialog === 'edit' && <ServiceFormDialog service={service} onClose={closeDialog} />}
      {dialog === 'retire' && (
        <ConfirmDialog
          title={`Retire ${service.name}?`}
          confirmLabel="Retire service"
          isPending={retire.isPending}
          onConfirm={() => retire.mutate()}
          onClose={closeDialog}
        >
          New incidents can no longer be reported against it. Its history and runbooks are kept, and you can
          restore it later.
        </ConfirmDialog>
      )}
    </>
  );
}
