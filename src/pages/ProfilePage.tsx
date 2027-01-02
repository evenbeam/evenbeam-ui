import { KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useChangeMyName, useChangeMyPassword, useEndSession, useMyPasswordLinks, useMySessions } from '../api/accounts';
import { useProjects, useTeams } from '../api/queries';
import { useMe } from '../auth/session';
import { TwoStepLine } from '../auth/TwoStepCard';
import { Button, Card, CardHeader, ErrorState, Facts, Modal, PageHeader, Segmented, Spinner, TextField, useToast, WindowFoot } from '../components/ui';
import { I18n, t } from '../i18n';
import { Page } from '../layout/AppShell';
import type { Me, PasswordLinkRecord } from '../api/types';
import { formatAgo, formatDate } from '../lib/format';
import { SettingLine } from '../operate/SettingLine';
import { Theme, useTheme } from '../theme/theme';

export const MIN_PASSWORD = 12;

/** The signed-in user changes the own name and password, and sees the own roles. */
export function ProfilePage() {
  const { data: me } = useMe();
  return (
    <Page>
      <PageHeader title={t('Profile')} />
      {me ? (
        <div className="grid items-start gap-3.5 xl:grid-cols-[3fr_2fr]">
          <Card className="overflow-hidden">
            <MyName key={me.username} me={me} />
            <MyPassword />
            <TwoStepLine me={me} />
            <SettingLine label={t('Language')}>
              <span className="inline-flex"><Segmented label={t('Language')} value={I18n.language} options={I18n.LANGUAGES.map(({ code, name }) => ({ value: code, label: name }))} onChange={(code) => I18n.change(code)} /></span>
            </SettingLine>
            <ThemeLine />
          </Card>
          <MyRoles me={me} />
        </div>
      ) : (
        <Spinner />
      )}
    </Page>
  );
}

function MyName({ me }: { me: Me }) {
  const toast = useToast();
  const change = useChangeMyName();
  const [name, setName] = useState(me.display_name);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    change.mutate(name, {
      onSuccess: (saved) => {
        setName(saved.display_name);
        toast(t('Saved.'), 'success');
      },
    });
  };
  return (
    <section aria-label={t('You')}>
      <CardHeader title={t('You')} />
      <form onSubmit={submit} className="grid gap-4 px-[18px] pb-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <TextField label={t('Name')} required maxLength={200} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
        <TextField label={t('Username')} readOnly value={me.username} hint={t('It does not change, the records use it.')} />
        <div className="sm:pt-[26px]">
          <Button type="submit" variant="primary" busy={change.isPending} disabled={!name.trim() || name.trim() === me.display_name}>
            {t('Save')}
          </Button>
        </div>
      </form>
      {change.error && (
        <div className="px-4 pb-4">
          <ErrorState error={change.error} />
        </div>
      )}
    </section>
  );
}

function ThemeLine() {
  const theme = useTheme();
  return (
    <SettingLine label={t('Theme')}>
      <span className="inline-flex">
      <Segmented
        label={t('Theme')}
        value={theme}
        options={[
          { value: 'dark', label: t('Dark') },
          { value: 'light', label: t('Light') },
        ]}
        onChange={(name) => Theme.set(name)}
      />
      </span>
    </SettingLine>
  );
}

/** The roles in words: in the whole platform, in teams and in projects. */
function MyRoles({ me }: { me: Me }) {
  const teams = useTeams().data ?? [];
  const projects = useProjects().data ?? [];
  const facts = [
    ...(me.is_admin ? [{ name: t('Everywhere'), value: t('platform admin') }] : []),
    ...Object.entries(me.roles).map(([slug, role]) => ({ name: teams.find((team) => team.slug === slug)?.name ?? slug, value: t('{0} of the team', t(role)) })),
    ...Object.entries(me.project_roles ?? {}).map(([slug, role]) => ({ name: projects.find((project) => project.slug === slug)?.name ?? slug, value: t(role) })),
  ];
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('What you can do')} note={t('A team lead changes it.')} />
      <div className="px-[18px] pb-[18px] text-[13px]">{facts.length ? <Facts facts={facts} /> : <span className="text-ink-muted">{t('You are in no team yet.')}</span>}</div>
      <MySessions />
    </Card>
  );
}

/** The browsers where the account is open; any other one can be signed out. */
function MySessions() {
  const sessions = useMySessions();
  const end = useEndSession();
  const toast = useToast();
  return (
    <section aria-label={t('Signed in on')} className="border-t border-line">
      <CardHeader title={t('Signed in on')} />
      {sessions.error ? (
        <ErrorState error={sessions.error} />
      ) : (
        <ul className="text-[13px]">
          {sessions.data?.map((session) => (
            <li key={session.id} className="flex min-h-11 items-center gap-3 border-t border-line px-[18px] py-2">
              <span className="min-w-0 flex-1 text-ink">{session.device || t('Unknown browser')}</span>
              <span className="text-ink-muted">{session.here ? t('this browser') : formatAgo(session.created_at)}</span>
              {!session.here && (
                <Button
                  size="sm"
                  variant="ghost"
                  busy={end.isPending}
                  aria-label={t('Sign out {0}', session.device || t('Unknown browser'))}
                  onClick={() => end.mutate(session.id, { onSuccess: () => toast(t('Signed out.'), 'success'), onError: (error) => toast(error.message, 'error') })}
                >
                  {t('Sign out')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The links that an admin made in the last 90 days: who, when, and what came of them. */
function PasswordLinks() {
  const links = useMyPasswordLinks().data ?? [];
  if (links.length === 0) return null;
  return (
    <ul aria-label={t('Password links from an admin')} className="border-t border-line px-4 py-3 text-[13px] text-ink-soft">
      {links.map((link) => (
        <li key={link.id}>
          {t('{0}: a password link of {1}', formatDate(link.created_at), link.created_by ?? t('an admin'))} · <span className="font-semibold text-ink">{linkState(link)}</span>
        </li>
      ))}
    </ul>
  );
}

function linkState(link: PasswordLinkRecord): string {
  if (link.used_at) return t('used on {0}', formatDate(link.used_at));
  if (link.cancelled_at) return t('cancelled');
  return link.open ? t('waits for you') : t('too old');
}

function MyPassword() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SettingLine label={t('Password')} hint={t('at least 12 characters')}>
        <Button size="sm" onClick={() => setOpen(true)}>
          <KeyRound aria-hidden className="size-3.5" /> {t('Change the password')}
        </Button>
      </SettingLine>
      <PasswordLinks />
      {open && <ChangePassword onClose={() => setOpen(false)} />}
    </>
  );
}

function ChangePassword({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const change = useChangeMyPassword();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    change.mutate(
      { current, password },
      {
        onSuccess: () => {
          toast(t('Your password is changed. Your other devices are signed out.'), 'success');
          onClose();
        },
      },
    );
  };
  return (
    <Modal size="md" title={t('Change the password')} note={t('Your other devices are signed out.')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label={t('Current password')} type="password" required autoFocus autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
        <TextField
          label={t('New password')}
          type="password"
          required
          minLength={MIN_PASSWORD}
          autoComplete="new-password"
          hint={t('At least 12 characters.')}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {change.error && <ErrorState error={change.error} />}
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" busy={change.isPending}>
            {t('Change the password')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
