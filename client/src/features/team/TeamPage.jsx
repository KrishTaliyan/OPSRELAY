import { useMemo, useState } from 'react';
import { KeyRound, Pencil, UserCheck, UserPlus, UserX } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, RoleBadge } from '../../components/common/Badges.jsx';
import { DataTable } from '../../components/common/DataTable.jsx';
import { FilterBar, FilterSelect, SearchInput } from '../../components/common/Filters.jsx';
import { EmptyState, QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Person } from '../../components/ui/Avatar.jsx';
import { Button, IconButton } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { ROLE, toOptions } from '../../lib/options.js';
import { useSession } from '../auth/api.js';
import { useCan } from '../auth/useCan.js';
import { useTeam, useUpdateMember } from './api.js';
import { AddMemberDialog, DeactivateMemberDialog, EditMemberDialog, ResetPasswordDialog } from './MemberDialogs.jsx';

const DEFAULTS = { search: '', role: '', isActive: '' };

function MemberActions({ member, isSelf, onOpen }) {
  const update = useUpdateMember({ success: `${member.name} can sign in again.` });
  return (
    <div className="flex lg:justify-end">
      <IconButton icon={Pencil} label={`Edit ${member.name}`} onClick={() => onOpen('edit', member)} />
      {!isSelf && (
        <IconButton
          icon={KeyRound}
          label={`Reset password for ${member.name}`}
          onClick={() => onOpen('password', member)}
        />
      )}
      {!isSelf &&
        (member.isActive ? (
          <IconButton
            icon={UserX}
            label={`Deactivate ${member.name}`}
            onClick={() => onOpen('deactivate', member)}
          />
        ) : (
          <IconButton
            icon={UserCheck}
            label={`Reactivate ${member.name}`}
            disabled={update.isPending}
            onClick={() => update.mutate({ id: member.id, isActive: true })}
          />
        ))}
    </div>
  );
}

export function TeamPage() {
  const can = useCan();
  const { data: user } = useSession();
  const [dialog, setDialog] = useState(null);
  const { filters, setFilters, reset, activeCount } = useUrlFilters(DEFAULTS);
  const team = useTeam(filters);
  const closeDialog = () => setDialog(null);
  const canSeeEmail = can.operate;

  const columns = useMemo(
    () =>
      [
        { key: 'name', header: 'Name', primary: true, cell: (row) => <Person person={row} /> },
        canSeeEmail && { key: 'email', header: 'Email', cell: (row) => <span className="break-all">{row.email}</span> },
        { key: 'role', header: 'Role', cell: (row) => <RoleBadge value={row.role} /> },
        {
          key: 'status',
          header: 'Account',
          cell: (row) => <Badge tone={row.isActive ? 'ok' : 'neutral'}>{row.isActive ? 'Active' : 'Deactivated'}</Badge>,
        },
        {
          key: 'incidents',
          header: 'Active incidents',
          cell: (row) =>
            row.activeIncidentCount > 0 ? (
              <Link to={`/incidents?status=ACTIVE&assigneeId=${row.id}`} className="link tabular-nums">
                {row.activeIncidentCount}
              </Link>
            ) : (
              <span className="text-muted">0</span>
            ),
        },
        can.administer && {
          key: 'actions',
          header: <span className="sr-only">Actions</span>,
          cell: (row) => (
            <MemberActions
              member={row}
              isSelf={row.id === user.id}
              onOpen={(kind, member) => setDialog({ kind, member })}
            />
          ),
        },
      ].filter(Boolean),
    [can.administer, canSeeEmail, user.id],
  );

  return (
    <>
      <PageHeader
        title="Team"
        description="Everyone with access, and what they are working on."
        actions={
          can.administer && (
            <Button variant="primary" icon={UserPlus} onClick={() => setDialog({ kind: 'add' })}>
              Add member
            </Button>
          )
        }
      />
      <Panel flush>
        <FilterBar activeCount={activeCount} onReset={reset}>
          <SearchInput
            value={filters.search}
            onChange={(search) => setFilters({ search })}
            placeholder={canSeeEmail ? 'Search by name or email' : 'Search by name'}
          />
          <FilterSelect
            label="Role"
            value={filters.role}
            onChange={(role) => setFilters({ role })}
            options={toOptions(ROLE)}
          />
          <FilterSelect
            label="Account"
            value={filters.isActive}
            onChange={(isActive) => setFilters({ isActive })}
            options={[
              { value: 'true', label: 'Active' },
              { value: 'false', label: 'Deactivated' },
            ]}
          />
        </FilterBar>
        <QueryState query={team} loading={<Skeleton rows={4} />}>
          {({ items }) =>
            items.length === 0 ? (
              <EmptyState
                title="Nobody matches these filters"
                action={<Button onClick={reset}>Reset filters</Button>}
              />
            ) : (
              <DataTable caption="Team members" columns={columns} rows={items} />
            )
          }
        </QueryState>
      </Panel>

      {dialog?.kind === 'add' && <AddMemberDialog onClose={closeDialog} />}
      {dialog?.kind === 'edit' && (
        <EditMemberDialog member={dialog.member} isSelf={dialog.member.id === user.id} onClose={closeDialog} />
      )}
      {dialog?.kind === 'password' && <ResetPasswordDialog member={dialog.member} onClose={closeDialog} />}
      {dialog?.kind === 'deactivate' && <DeactivateMemberDialog member={dialog.member} onClose={closeDialog} />}
    </>
  );
}
