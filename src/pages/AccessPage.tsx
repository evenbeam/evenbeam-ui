import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, KeyRound, Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { useState } from 'react';
import { useMakePasswordLink } from '../api/accounts';
import { api } from '../api/client';
import { appUrl, CopyLink } from '../components/CopyLink';
import { keys, useProjects, useUsers } from '../api/queries';
import type { ApiKey, ApiKeyCreated, ProjectRole } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, EmptyState, ErrorState, InfoBox, Modal, Mono, PageHeader, SearchBox, Segmented, SelectField, Spinner, Table, Td, TextField, Th, useToast, WindowFoot } from '../components/ui';
import { cn } from '../lib/utils';
import { Page } from '../layout/AppShell';
import { formatDate } from '../lib/format';
import { t } from '../i18n';
import { UsersTable } from './UsersCard';

type Tab = 'people' | 'keys';

/** The people and the API keys, one at a time (canvas: People). */
export function AccessPage() {
  const admin = useAccess()?.canAdmin('user.manage') ?? false;
  const [params, setParams] = useSearchParams();
  const users = useUsers(admin);
  const ownKeys = useApiKeys();
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const tab: Tab = admin && params.get('tab') !== 'keys' ? 'people' : 'keys';
  return (
    <Page>
      <PageHeader
        title={admin ? t('People') : t('API keys')}
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus aria-hidden className="size-4" /> {tab === 'people' ? t('New person') : t('New key')}
          </Button>
        }
      />
      <Card className="overflow-hidden">
        {admin && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-[18px] py-3.5">
            <Segmented
              label={t('People and keys')}
              value={tab}
              onChange={(value) => setParams(value === 'keys' ? { tab: 'keys' } : {}, { replace: true })}
              options={[
                { value: 'people', label: t('People {0}', users.data?.length ?? '') },
                { value: 'keys', label: t('My API keys {0}', ownKeys.data?.length ?? '') },
              ]}
            />
            {tab === 'people' && <SearchBox label={t('Find a user')} value={search} onChange={setSearch} />}
          </div>
        )}
        {tab === 'people' ? <UsersTable search={search} /> : <ApiKeys />}
      </Card>
      {adding && (tab === 'people' ? <NewPerson onClose={() => setAdding(false)} /> : <NewKey onClose={() => setAdding(false)} />)}
    </Page>
  );
}

function useApiKeys() {
  return useQuery({
    queryKey: keys.apiKeys,
    queryFn: async (): Promise<ApiKey[]> => (await api.GET('/api/v1/me/api-keys')).data ?? [],
  });
}

/** A key for CI or a script: made here, shown once. */
function NewKey({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState('');
  const [days, setDays] = useState('90');
  const [project, setProject] = useState('');
  const [role, setRole] = useState<ProjectRole | ''>('');
  const choices = (useProjects().data ?? []).filter((item) => item.member && !item.archived);
  const create = useMutation({
    mutationFn: async () =>
      (
        await api.POST('/api/v1/me/api-keys', {
          body: { name, expires_in_days: days ? Number(days) : null, project: project || null, role: project && role ? role : null },
        })
      ).data as ApiKeyCreated,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.apiKeys }),
  });
  const copy = async (key: string) => {
    await navigator.clipboard.writeText(key);
    toast(t('Key copied.'), 'success');
  };
  if (create.data)
    return (
      <Modal size="md" title={t('Copy the key now')} note={t('Evenbeam keeps only its hash, so nobody can read the key again.')} onClose={onClose}>
        <div role="status" className="flex flex-col gap-4">
          <div className="flex items-center gap-2 rounded-[10px] border border-line bg-canvas px-3.5 py-3">
            <Mono className="flex-1 break-all text-ink">{create.data.key}</Mono>
            <Button size="sm" aria-label={t('Copy the key')} onClick={() => void copy(create.data.key)}>
              <Copy aria-hidden className="size-4" />
            </Button>
          </div>
          <WindowFoot left={<span />}>
            <Button variant="primary" onClick={onClose}>
              {t('Done')}
            </Button>
          </WindowFoot>
        </div>
      </Modal>
    );
  return (
    <Modal size="md" title={t('New key')} note={t('For CI and scripts, with your access or less.')} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={t('Name')} required placeholder={t('github-actions')} value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label={t('Ends after days')} type="number" min={1} max={365} hint={t('1 to 365. Empty: it does not end.')} value={days} onChange={(e) => setDays(e.target.value)} />
          <SelectField label={t('Project')} value={project} onChange={(e) => setProject(e.target.value)} hint={t('A key for CI needs one project only.')}>
            <option value="">{t('Every project (like me)')}</option>
            {choices.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </SelectField>
          <SelectField label={t('Key role')} value={role} disabled={!project} onChange={(e) => setRole(e.target.value as ProjectRole | '')} hint={t('At most your own role.')}>
            <option value="">{t('My role')}</option>
            <option value="viewer">{t('viewer')}</option>
            <option value="reviewer">{t('reviewer')}</option>
            <option value="engineer">{t('engineer')}</option>
            <option value="lead">{t('lead')}</option>
          </SelectField>
        </div>
        {create.error && <ErrorState error={create.error} />}
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" busy={create.isPending}>
            {t('Create key')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}

function ApiKeys() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const list = useApiKeys();
  const revoke = useMutation({
    mutationFn: async (prefix: string) => {
      await api.DELETE('/api/v1/me/api-keys/{prefix}', { params: { path: { prefix } } });
    },
    onSuccess: () => {
      toast(t('Key revoked.'), 'success');
      void queryClient.invalidateQueries({ queryKey: keys.apiKeys });
    },
    onError: (error) => toast(error.message, 'error'),
  });
  return (
    <section aria-label={t('API keys')}>
      {list.error ? (
        <ErrorState error={list.error} />
      ) : list.isPending ? (
        <Spinner />
      ) : list.data.length === 0 ? (
        <EmptyState title={t('No API keys.')} />
      ) : (
        <Table aria-label={t('Your API keys')}>
          <thead>
            <tr>
              <Th>{t('Name')}</Th>
              <Th>{t('Role')}</Th>
              <Th>{t('Project')}</Th>
              <Th>{t('Last used')}</Th>
              <Th>{t('Ends')}</Th>
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {list.data.map((key) => (
              <tr key={key.prefix} className={cn(key.revoked_at && 'opacity-60')}>
                <Td title={t('created {0}', formatDate(key.created_at))}>
                  <span className="block font-semibold text-strong">{key.name}</span>
                  <Mono className="text-xs text-ink-muted">{key.prefix}…</Mono>
                </Td>
                <Td>{key.role ?? (key.project ? t('my role') : t('like me'))}</Td>
                <Td>{key.project ?? t('every project')}</Td>
                <Td className="whitespace-nowrap">{key.last_used_at ? formatDate(key.last_used_at) : t('never')}</Td>
                <Td className="whitespace-nowrap">{key.revoked_at ? t('revoked') : key.expires_at ? formatDate(key.expires_at) : t('no expiry')}</Td>
                <Td className="text-right">
                  {!key.revoked_at && (
                    <Button size="sm" onClick={() => revoke.mutate(key.prefix)} aria-label={t('Revoke {0}', key.name)}>
                      {t('Revoke')}
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  );
}

/** The admin names the person; the person sets the password with the link. */
function NewPerson({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const makeLink = useMakePasswordLink();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const create = useMutation({
    mutationFn: async () => {
      await api.POST('/api/v1/users', { body: { username, display_name: displayName, is_admin: isAdmin, is_auditor: false } });
    },
    onSuccess: () => {
      makeLink.mutate(username);
      toast(t('{0} is here now.', username), 'success');
      void queryClient.invalidateQueries({ queryKey: keys.users });
    },
  });
  if (create.isSuccess)
    return (
      <Modal size="md" title={t('Send this link to {0}', displayName || username)} note={t('It works one time, for 24 hours. The person sets the password with it.')} onClose={onClose}>
        <div className="flex flex-col gap-4">
          {makeLink.error ? <ErrorState error={makeLink.error} /> : makeLink.data ? <CopyLink link={appUrl(`password#${makeLink.data.token}`)} /> : <Spinner />}
          <p className="text-[13px] text-ink-muted">
            {t('The person sees projects after a team takes them in.')}{' '}
            <Link to="/teams" className="text-link hover:underline">
              {t('Open Teams')}
            </Link>
          </p>
          <WindowFoot left={<span />}>
            <Button variant="primary" onClick={onClose}>
              {t('Done')}
            </Button>
          </WindowFoot>
        </div>
      </Modal>
    );
  return (
    <Modal size="md" title={t('New person')} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={t('Username')} required value={username} onChange={(e) => setUsername(e.target.value)} />
          <TextField label={t('Name')} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <label className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3', isAdmin ? 'border-primary-500' : 'border-line-strong')}>
          <input type="checkbox" aria-label={t('Platform admin')} checked={isAdmin} onChange={(e) => setIsAdmin(e.target.checked)} className="size-4 accent-primary-500" />
          <span className="text-sm">
            <b className="block font-semibold text-strong">{t('Platform admin')}</b>
            <span className="text-[13px] text-ink-muted">{t('sees every project, the providers and the people')}</span>
          </span>
        </label>
        <InfoBox Icon={KeyRound}>{t('You get a link. The person sets the password with it.')}</InfoBox>
        {create.error && <ErrorState error={create.error} />}
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" busy={create.isPending}>
            {t('Create and get the link')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
