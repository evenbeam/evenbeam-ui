import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import type { Invite, Team } from '../api/types';
import { Button, Card, CardHeader, Table, Td, Th, useToast } from '../components/ui';
import { formatDate } from '../lib/format';
import { t } from '../i18n';

/** The sign-up links of a team that still work. */
export function TeamInvites({ team }: { team: Team }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const key = ['invites', team.slug] as const;
  const invites = useQuery({
    queryKey: key,
    queryFn: async (): Promise<Invite[]> =>
      (await api.GET('/api/v1/teams/{team}/invites', { params: { path: { team: team.slug } } })).data ?? [],
  });
  const fail = (error: Error) => toast(error instanceof ApiError ? error.message : t('The change failed.'), 'error');
  const revoke = useMutation({
    mutationFn: async (prefix: string) => {
      await api.DELETE('/api/v1/teams/{team}/invites/{prefix}', { params: { path: { team: team.slug, prefix } } });
    },
    onSuccess: () => {
      toast(t('Link revoked.'), 'success');
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: fail,
  });

  const active = (invites.data ?? []).filter((invite) => invite.active);
  if (active.length === 0) return null;

  return (
    <Card aria-label={t('Invite links of {0}', team.name)} className="overflow-hidden">
      <CardHeader title={t('Invite links')} note={t('each person picks a username and a password')} />
        <Table aria-label={t('Active links')}>
          <thead>
            <tr>
              <Th>{t('Team role')}</Th>
              <Th>{t('Also in a project')}</Th>
              <Th>{t('Used')}</Th>
              <Th>{t('Until')}</Th>
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {active.map((invite) => (
              <tr key={invite.prefix}>
                <Td title={invite.prefix}>{t(invite.role)}</Td>
                <Td>{invite.project ? `${invite.project}: ${invite.project_role}` : '–'}</Td>
                <Td>{t('{0} of {1}', invite.uses, invite.max_uses)}</Td>
                <Td className="whitespace-nowrap">{formatDate(invite.expires_at)}</Td>
                <Td className="text-right">
                  <Button size="sm" onClick={() => revoke.mutate(invite.prefix)} aria-label={t('Revoke link {0}', invite.prefix)}>
                    {t('Revoke')}
                  </Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
    </Card>
  );
}
