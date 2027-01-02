import { Check } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useOperation, useSaveOperation } from '../api/platform';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Facts, InfoBox, PageHeader, SelectInput, useToast } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { AdminTwoStep } from '../operate/AdminTwoStep';
import { HOURS } from '../operate/hours';
import { KeepingCard } from '../operate/KeepingCard';
import { OperationField } from '../operate/OperationField';
import { SettingLine } from '../operate/SettingLine';

/** What an admin changes without a restart (canvas: Operate, Settings). */
export function SettingsPage() {
  const admin = useAccess()?.canAdmin('platform.admin') ?? false;
  const settings = useOperation(admin);
  return (
    <Page>
      <PageHeader title={t('Settings')} />
      {!admin ? (
        <Card>
          <EmptyState title={t('Only an admin changes these settings.')} />
        </Card>
      ) : settings.error ? (
        <ErrorState error={settings.error} />
      ) : (
        <div className="grid items-start gap-3.5 xl:grid-cols-[3fr_2fr]">
          <Card className="overflow-hidden">
            <CardHeader title={t('Runs')} />
            <OperationField name="max_running" label={t('At the same time')} hint={t('the others wait in the queue')} options={[1, 2, 4, 8, 16].map((value) => ({ value, label: String(value) }))} />
            <OperationField
              name="max_running_per_project"
              label={t('Of one project')}
              hint={t('so that one project does not block the others')}
              options={[1, 2, 4, 8].map((value) => ({ value, label: String(value) }))}
            />
            <CardHeader title={t('Messages')} />
            <OperationField name="morning_hour_utc" label={t('Morning message')} hint={t('your local time')} options={HOURS.map((hour) => ({ value: hour.utc, label: hour.label }))} />
            <MessageLanguage />
            {settings.data && <PublicAddress key={settings.data.public_url} value={settings.data.public_url ?? ''} />}
          </Card>
          <div className="flex min-w-0 flex-col gap-3.5">
            <Card className="overflow-hidden">
              <AdminTwoStep />
              <KeepingCard />
            </Card>
            <Card className="overflow-hidden">
              <CardHeader title={t('Only these need the terminal')} />
              <div className="flex flex-col gap-4 px-[18px] pb-[18px]">
                <Facts
                  facts={[
                    { name: t('New version'), value: t('work in the queue continues after it') },
                    { name: t('Database, ports'), value: t('set once, at the installation') },
                    { name: t('More workers'), value: t('the running ones do not stop') },
                  ]}
                />
                <InfoBox Icon={Check}>{t('Everything else works at once. Running gates finish with the old value.')}</InfoBox>
              </div>
            </Card>
          </div>
        </div>
      )}
    </Page>
  );
}

function PublicAddress({ value }: { value: string }) {
  const save = useSaveOperation();
  const toast = useToast();
  const [url, setUrl] = useState(value);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ public_url: url.trim() }, { onSuccess: () => toast(t('Saved, in use now.'), 'success') });
  };
  return (
    <form onSubmit={submit}>
      <SettingLine label={t('Address of this Evenbeam')} hint={t('a link in a message opens it')}>
        <span className="flex flex-col gap-2">
          <input aria-label={t('Address of this Evenbeam')} value={url} placeholder={window.location.origin} onChange={(event) => setUrl(event.target.value)} className="h-9 w-full rounded-lg border border-line-strong bg-well px-3 text-[13px] text-ink" />
          {save.error && <span className="text-xs text-fail">{save.error.message}</span>}
          {url.trim() !== value && (
            <Button type="submit" size="sm" busy={save.isPending}>
              {t('Save')}
            </Button>
          )}
        </span>
      </SettingLine>
    </form>
  );
}

/** The language of the messages to a channel: a channel has readers, not one user. */
function MessageLanguage() {
  const settings = useOperation().data;
  const save = useSaveOperation();
  const toast = useToast();
  return (
    <SettingLine label={t('Language of the messages')}>
    <SelectInput
      label={t('Language of the messages')}
      className="w-full"
      value={settings?.message_language ?? 'en'}
      disabled={!settings || save.isPending}
      onChange={(event) => save.mutate({ message_language: event.target.value as 'en' | 'tr' }, { onSuccess: () => toast(t('Saved, in use now.'), 'success'), onError: (error) => toast(error.message, 'error') })}
    >
      <option value="en">English</option>
      <option value="tr">Türkçe</option>
    </SelectInput>
    </SettingLine>
  );
}
