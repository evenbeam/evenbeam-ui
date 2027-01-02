import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserMinus } from 'lucide-react';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import { keys, useProjectMembers, useProjects, useUsers } from '../api/queries';
import type { Project, Role, Team } from '../api/types';
import { Card, Menu, Table, Td, Th, useToast } from '../components/ui';
import { useAccess } from '../auth/session';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { t } from '../i18n';

const ROLES: Role[] = ['viewer', 'engineer', 'lead'];

/** The members of a team and their roles; a lead changes them. */
export function TeamMembers({ team, canManage }: { team: Team; canManage: boolean }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const admin = useAccess()?.canAdmin('user.manage') ?? false;
  const seen = new Map((useUsers(admin).data ?? []).map((user) => [user.username, user.last_seen_at]));

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.teams });
  const fail = (error: Error) => toast(error instanceof ApiError ? error.message : t('The change failed.'), 'error');

  const setMember = useMutation({
    mutationFn: async (member: { username: string; role: Role }) =>
      (
        await api.PUT('/api/v1/teams/{team}/members/{username}', {
          params: { path: { team: team.slug, username: member.username } },
          body: { role: member.role },
        })
      ).data,
    onSuccess: () => void refresh(),
    onError: fail,
  });
  const removeMember = useMutation({
    mutationFn: async (member: string) => {
      await api.DELETE('/api/v1/teams/{team}/members/{username}', { params: { path: { team: team.slug, username: member } } });
    },
    onSuccess: () => void refresh(),
    onError: fail,
  });

  const members = Object.entries(team.members).sort(([a], [b]) => a.localeCompare(b));
  const leads = members.filter(([, memberRole]) => memberRole === 'lead').length;
  return (
    <>
      <Card className="overflow-hidden">
        {members.length === 0 ? (
          <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">{t('No members.')}</p>
        ) : (
          <Table aria-label={t('Members of {0}', team.name)}>
            <thead>
              <tr>
                <Th>{t('Name')}</Th>
                <Th>{t('Role')}</Th>
                <Th>{t('Works in')}</Th>
                {admin && <Th>{t('Last seen')}</Th>}
                <Th>
                  <span className="sr-only">{t('Actions')}</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {members.map(([member, memberRole]) => {
                const last = memberRole === 'lead' && leads === 1;
                return (
                  <tr key={member}>
                    <Td className="font-semibold text-strong">{member}</Td>
                    <Td className={cn('whitespace-nowrap', last && 'text-link')}>
                      {last ? (
                        t('lead (the only one)')
                      ) : canManage ? (
                        <select
                          aria-label={`${t('Role of')} ${member}`}
                          value={memberRole}
                          onChange={(e) => setMember.mutate({ username: member, role: e.target.value as Role })}
                          className="h-[34px] w-32 rounded-lg border border-line-strong bg-well px-2 text-[13px] text-ink"
                        >
                          {ROLES.map((option) => (
                            <option key={option} value={option}>
                              {t(option)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        memberRole
                      )}
                    </Td>
                    <Td className="text-ink-muted">{memberRole === 'lead' ? t('every project') : <ProjectRoles team={team.slug} member={member} />}</Td>
                    {admin && <Td className="whitespace-nowrap text-ink-muted">{seen.get(member) ? formatAgo(seen.get(member)!) : t('never')}</Td>}
                    <Td className="text-right">
                      {canManage && !last && (
<Menu label={t('More for {0}', member)} items={[{ label: t('Take out of the team'), Icon: UserMinus, onSelect: () => removeMember.mutate(member), danger: true }]} />
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

/** The roles of a member in the projects of the team that the user can open. */
function ProjectRoles({ team, member }: { team: string; member: string }) {
  const projects = useProjects();
  const list = (projects.data ?? []).filter((project) => project.team === team && project.member && !project.archived);
  return (
    <span className="flex flex-wrap gap-x-3">
      {list.map((project) => (
        <ProjectRoleOf key={project.slug} project={project} member={member} />
      ))}
    </span>
  );
}

function ProjectRoleOf({ project, member }: { project: Project; member: string }) {
  const members = useProjectMembers(project.slug);
  const role = members.data?.find((item) => item.username === member)?.role;
  return role ? <span>{`${project.name}: ${t(role)}`}</span> : null;
}
