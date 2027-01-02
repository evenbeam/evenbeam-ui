import { useKeeping, useSaveKeeping } from '../api/accounts';
import type { KeepingSettings } from '../api/types';
import { CardHeader, SelectInput, useToast } from '../components/ui';
import { t } from '../i18n';
import { formatDate } from '../lib/format';
import { SettingLine } from './SettingLine';

type Name = 'archived_days' | 'run_days' | 'audit_days';

/** The days to choose from. 0 keeps the data until somebody deletes it. */
const ROWS: [name: Name, label: string, hint: string, days: number[]][] = [
  ['archived_days', t('Archived things'), t('Agents, prompts, datasets and workflows in the archive.'), [7, 30, 90, 180, 365, 0]],
  ['run_days', t('Runs and chats'), t('The questions and the answers. The runs that prove a live version stay.'), [30, 90, 180, 365, 0]],
  ['audit_days', t('Audit log'), t('Who did what.'), [90, 180, 365, 730, 0]],
];

/** After how many days old data is deleted for good. */
export function KeepingCard() {
  const settings = useKeeping().data;
  const save = useSaveKeeping();
  const toast = useToast();
  const change = (now: KeepingSettings, name: Name, value: number) =>
    save.mutate(
      { archived_days: now.archived_days!, run_days: now.run_days!, audit_days: now.audit_days!, [name]: value, reason: '' },
      { onSuccess: () => toast(t('Saved, in use tonight.'), 'success'), onError: (error) => toast(error.message, 'error') },
    );
  const waits = settings?.starts_at && new Date(settings.starts_at) > new Date();
  return (
    <>
      <CardHeader title={t('Delete old data after')} />
        {ROWS.map(([name, label, hint, days]) => {
          const value = settings?.[name];
          const options = value === undefined || days.includes(value) ? days : [value, ...days];
          return (
            <SettingLine key={name} label={label} hint={hint}>
            <SelectInput label={label} className="w-full" value={value ?? ''} disabled={!settings || save.isPending} onChange={(event) => change(settings!, name, Number(event.target.value))}>
              {options.map((count) => (
                <option key={count} value={count}>
                  {count === 0 ? t('never') : t('{0} days', count)}
                </option>
              ))}
            </SelectInput>
            </SettingLine>
          );
        })}
        {waits && <p className="border-t border-line px-[18px] py-3 text-xs text-ink-muted">{t('Nothing is deleted before {0}.', formatDate(settings.starts_at!))}</p>}
    </>
  );
}
