import { CircleHelp, KeyRound, LogOut } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useProjects, useSystemStatus } from '../api/queries';
import { useLogout, useMe } from '../auth/session';
import { StatusDot } from '../components/ui';
import { I18n, t } from '../i18n';
import { cn } from '../lib/utils';
import { useSelectedProject } from '../projects/ProjectContext';
import { Theme, useTheme } from '../theme/theme';
import { PANEL, PANEL_ROW, PanelLine, PanelText } from './BarPanel';
import { HelpWindow } from './HelpWindow';
import { usePopover } from './usePopover';

/** True when the key press comes from a field, where ? is text. */
function typing(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  return Boolean(target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)));
}

/** The account: profile, language, theme, help and the way out. The ? key opens the help on any page. */
export function UserMenu() {
  const { box, open, setOpen } = usePopover();
  const [help, setHelp] = useState(false);
  const { data: me } = useMe();
  const theme = useTheme();
  const logout = useLogout();
  const navigate = useNavigate();
  const name = me?.display_name || me?.username || '';
  const initials = (name || '?').slice(0, 2).toUpperCase();
  const signOut = () => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) });

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== '?' || event.ctrlKey || event.metaKey || typing(event)) return;
      event.preventDefault();
      setHelp((value) => !value);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-label={t('Account: {0}', name)}
        title={name}
        onClick={() => setOpen(!open)}
        className="grid size-[30px] place-items-center rounded-full bg-line-strong text-[11px] font-semibold text-strong transition hover:brightness-125"
      >
        {initials}
      </button>
      {open && (
        <div role="dialog" aria-label={t('Account')} className={cn(PANEL, 'absolute top-full right-0 mt-3 w-[290px]')}>
          <div className="flex items-center gap-3 px-2.5 py-2">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-line-strong text-xs font-semibold text-strong">
              {initials}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-semibold text-strong">{name}</span>
              <RoleHere />
            </span>
          </div>
          <PanelLine />
          <Link to="/profile" className={cn(PANEL_ROW, 'min-h-[38px]')}>
            <PanelText icon={KeyRound} name={t('Profile and password')} />
          </Link>
          <Switch label={t('Language')} value={I18n.language} options={I18n.LANGUAGES.map(({ code, name: text }) => ({ value: code, text }))} onChange={(code) => I18n.change(code)} />
          <Switch
            label={t('Theme')}
            value={theme}
            options={[
              { value: 'dark', text: t('Dark') },
              { value: 'light', text: t('Light') },
            ]}
            onChange={(value) => Theme.set(value)}
          />
          <PanelLine />
          <button
            type="button"
            aria-label={t('Help')}
            className={cn(PANEL_ROW, 'min-h-[38px]')}
            onClick={() => {
              setOpen(false);
              setHelp(true);
            }}
          >
            <PanelText icon={CircleHelp} name={t('Help')} end="?" />
          </button>
          <button type="button" onClick={signOut} disabled={logout.isPending} className={cn(PANEL_ROW, 'min-h-[38px]')}>
            <PanelText icon={LogOut} name={t('Sign out')} />
          </button>
          <Connection />
        </div>
      )}
      {help && <HelpWindow onClose={() => setHelp(false)} />}
    </div>
  );
}

/** The role of the user in the selected project. */
function RoleHere(): ReactNode {
  const { data: me } = useMe();
  const selected = useSelectedProject();
  const project = useProjects().data?.find((item) => item.slug === selected);
  const role = project?.kind === 'personal' ? 'owner' : (project?.role ?? (me?.is_admin ? 'admin' : undefined));
  const text = role && project ? t('{0} in {1}', t(role), project.name) : me?.is_admin ? t('admin') : me?.username;
  return <span className="truncate text-xs text-ink-muted">{text}</span>;
}

/** Where the models may be: only here, or also at a provider. */
function Connection(): ReactNode {
  const { data } = useSystemStatus();
  if (!data) return null;
  return (
    <p className="px-2.5 pt-2 pb-1">
      <StatusDot tone={data.gateway.reachable ? 'up' : 'down'}>{data.gateway.reachable ? t(data.gateway.egress_mode ?? '') : t('gateway unreachable')}</StatusDot>
    </p>
  );
}

function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; text: string }[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-3 px-2.5 py-1 text-[13px] text-ink-muted">
      {label}
      <span className="flex gap-0.5 rounded-[9px] bg-canvas p-[3px]">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => option.value !== value && onChange(option.value)}
            className={cn('min-h-7 rounded-md px-3 text-[13px] transition-colors', option.value === value ? 'bg-chip font-semibold text-chip-ink' : 'hover:text-ink')}
          >
            {option.text}
          </button>
        ))}
      </span>
    </div>
  );
}
