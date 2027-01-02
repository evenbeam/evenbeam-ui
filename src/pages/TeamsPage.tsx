import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useProjects, useTeams } from '../api/queries';
import type { Team } from '../api/types';
import { ArchiveButton } from '../archive/ArchiveButton';
import { EditTeam } from '../edit/details';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, SelectInput, Spinner, StateBar, Tabs, type TabItem } from '../components/ui';
import { Page } from '../layout/AppShell';
import { TeamMessages } from '../teams/ChannelCards';
import { CreateTeam } from '../teams/CreateTeam';
import { InviteWindow } from '../teams/InviteWindow';
import { TeamMembers } from '../teams/TeamMembers';
import { TeamProjects } from '../teams/TeamProjects';
import { RoleTable, RollbackRule } from '../teams/TeamRules';
import { t } from '../i18n';
import { TeamInvites } from './TeamInvites';

type Tab = 'members' | 'projects' | 'messages' | 'rules';

/** One team at a time: its members with the invite links, its projects and rules (canvas: Teams). */
export function TeamsPage() {
  const teams = useTeams();
  const projects = useProjects();
  const access = useAccess();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [inviting, setInviting] = useState(false);
  const team = teams.data?.find((item) => item.slug === params.get('team')) ?? teams.data?.[0];
  const count = (slug: string) => projects.data?.filter((project) => project.team === slug && !project.archived).length ?? 0;
  const items: TabItem<Tab>[] = team
    ? [
        { value: 'members', label: t('Members'), count: Object.keys(team.members).length },
        { value: 'projects', label: t('Projects'), count: count(team.slug) },
        { value: 'messages', label: t('Messages') },
        { value: 'rules', label: t('Rules') },
      ]
    : [];
  const tab = items.find((item) => item.value === params.get('tab'))?.value ?? 'members';
  const canManage = team ? (access?.can('team.members', team.slug) ?? false) : false;
  return (
    <Page>
      <PageHeader
        title={team?.name ?? t('Teams')}
        actions={
          <>
            {(teams.data?.length ?? 0) > 1 && team && (
              <span className="flex items-center gap-2.5 text-[13px] text-ink-muted">
                {t('Team')}
                <SelectInput label={t('Team')} className="w-52" value={team.slug} onChange={(event) => setParams({ team: event.target.value, tab })}>
                  {teams.data!.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name}
                      {!hasLead(item) && `, ${t('no lead')}`}
                    </option>
                  ))}
                </SelectInput>
              </span>
            )}
            {access?.canAdmin('team.create') && <Button onClick={() => setCreating(true)}>{t('New team')}</Button>}
            {team && canManage && (
              <Button variant="primary" onClick={() => setInviting(true)}>
                <Plus aria-hidden className="size-4" /> {t('Invite')}
              </Button>
            )}
          </>
        }
      />
      {team && !hasLead(team) && <StateBar label={t('State')} state={t('NO LEAD')} tone="wait" line={t('Nobody of the team can approve a version or manage the members. Add a lead.')} />}
      {teams.error ? (
        <ErrorState error={teams.error} />
      ) : teams.isPending ? (
        <Spinner />
      ) : (
        <>
            {!team ? (
              <Card>
                <EmptyState title={t('You are not a member of a team.')} />
              </Card>
            ) : (
              <div key={team.slug + tab} role="tabpanel" aria-label={items.find((item) => item.value === tab)?.label} className="eb-enter flex flex-col gap-3.5">
                <Tabs label={t('Team sections')} items={items} value={tab} onChange={(value) => setParams({ team: team.slug, tab: value })} />
                {tab === 'members' && <TeamMembers team={team} canManage={canManage} />}
                {tab === 'members' && canManage && <TeamInvites team={team} />}
                {tab === 'projects' && <TeamProjects team={team} />}
                {tab === 'messages' && <TeamMessages team={team} />}
                {tab === 'rules' && (
                  <>
                    <Card>
                      <CardHeader title={t('Rules')} />
                      <div className="px-[18px] pb-4">
                        <RollbackRule team={team} canManage={canManage} />
                      </div>
                    </Card>
                    <Card className="overflow-hidden">
                      <CardHeader title={t('What each role may do')} />
                      <RoleTable />
                    </Card>
                    {(canManage || access?.canAdmin('team.create')) && (
                      <div className="flex gap-2">
                        {canManage && <EditTeam team={team} />}
                        {access?.canAdmin('team.create') && <ArchiveButton thing={{ kind: 'team', key: team.slug }} name={team.name} />}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
        </>
      )}
      {creating && (
        <CreateTeam
          onClose={() => setCreating(false)}
          onCreated={(slug) => {
            setCreating(false);
            setParams({ team: slug });
          }}
        />
      )}
      {inviting && team && <InviteWindow team={team} onClose={() => setInviting(false)} />}
    </Page>
  );
}

function hasLead(team: Team): boolean {
  return Object.values(team.members).includes('lead');
}
