import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { keys, useProjects } from '../api/queries';
import type { ProjectRole, Role, Team } from '../api/types';
import { appUrl, CopyLink } from '../components/CopyLink';
import { Button, ErrorState, InfoBox, Modal, SelectField, TextField, useToast, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';

const ROLES: { value: Role; title: string; say: string }[] = [
  { value: 'viewer', title: t('Viewer'), say: t('reads everything, changes nothing') },
  { value: 'engineer', title: t('Engineer'), say: t('builds versions and runs gates') },
  { value: 'lead', title: t('Lead'), say: t('also promotes, approves and invites') },
];
const PROJECT_ROLES: ProjectRole[] = ['viewer', 'reviewer', 'engineer', 'lead'];

/** One window for a person with an account and for a link to people without one (canvas: Invite). */
export function InviteWindow({ team, onClose }: { team: Team; onClose: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const projects = (useProjects().data ?? []).filter((item) => item.team === team.slug && !item.archived);
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<Role>('engineer');
  const [project, setProject] = useState('');
  const [projectRole, setProjectRole] = useState<ProjectRole>('engineer');
  const [days, setDays] = useState('7');
  const [uses, setUses] = useState('1');
  const add = useMutation({
    mutationFn: async () => (await api.PUT('/api/v1/teams/{team}/members/{username}', { params: { path: { team: team.slug, username: username.trim() } }, body: { role } })).data,
    onSuccess: () => {
      toast(t('{0} is in the team.', username.trim()), 'success');
      void queryClient.invalidateQueries({ queryKey: keys.teams });
      onClose();
    },
  });
  const link = useMutation({
    mutationFn: async () =>
      (
        await api.POST('/api/v1/teams/{team}/invites', {
          params: { path: { team: team.slug } },
          body: { role, project: project || null, project_role: project ? projectRole : null, expires_in_days: Number(days), max_uses: Number(uses) },
        })
      ).data,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['invites', team.slug] }),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate();
  };
  if (link.data)
    return (
      <Modal size="md" title={t('Send this link')} note={t('Each person picks a username and a password with it.')} onClose={onClose}>
        <div className="flex flex-col gap-4">
          <CopyLink link={appUrl(`join#${link.data.token}`)} />
          <WindowFoot left={<span />}>
            <Button variant="primary" onClick={onClose}>
              {t('Done')}
            </Button>
          </WindowFoot>
        </div>
      </Modal>
    );
  return (
    <Modal size="md" title={t('Invite to {0}', team.name)} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label={t('Username, or nothing for a link')} value={username} onChange={(event) => setUsername(event.target.value)} />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13px] text-ink-muted">{t('Role')}</legend>
          {ROLES.map(({ value, title, say }) => (
            <label key={value} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5', role === value ? 'border-primary-500' : 'border-line-strong')}>
              <input type="radio" name="role" aria-label={title} checked={role === value} onChange={() => setRole(value)} className="size-4 accent-primary-500" />
              <span>
                <b className="block text-sm font-semibold text-strong">{title}</b>
                <span className="text-[13px] text-ink-muted">{say}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {!username.trim() && (
          <>
            <InfoBox Icon={Copy}>{Number(uses) > 1 ? t('No account yet? Create a link. It works for {0} people and ends in {1} days.', uses, days || '7') : t('No account yet? Create a link. It works one time and ends in {0} days.', days || '7')}</InfoBox>
            <details className="rounded-[10px] border border-line bg-canvas px-4 py-3 text-[13px]">
              <summary className="cursor-pointer text-ink">{t('More for the link')}</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <TextField label={t('Ends after days')} type="number" min={1} max={30} value={days} onChange={(event) => setDays(event.target.value)} />
                <TextField label={t('Most sign-ups')} type="number" min={1} max={500} value={uses} onChange={(event) => setUses(event.target.value)} />
                <SelectField label={t('Also in a project')} value={project} onChange={(event) => setProject(event.target.value)}>
                  <option value="">{t('(no project)')}</option>
                  {projects.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name}
                    </option>
                  ))}
                </SelectField>
                {project && (
                  <SelectField label={t('Project role')} value={projectRole} onChange={(event) => setProjectRole(event.target.value as ProjectRole)}>
                    {PROJECT_ROLES.map((option) => (
                      <option key={option} value={option}>
                        {t(option)}
                      </option>
                    ))}
                  </SelectField>
                )}
              </div>
            </details>
          </>
        )}
        {(add.error ?? link.error) && <ErrorState error={add.error ?? link.error} />}
        <WindowFoot onCancel={onClose}>
          <Button busy={link.isPending} disabled={Boolean(username.trim())} onClick={() => link.mutate()}>
            <Copy aria-hidden className="size-4" /> {t('Create a link')}
          </Button>
          <Button type="submit" variant="primary" busy={add.isPending} disabled={!username.trim()}>
            {t('Add')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
