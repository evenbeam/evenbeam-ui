import { PageHeader } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { NightlyChecks } from './NightlyChecks';

/** The nightly checks of the live versions (canvas: Operate). */
export function ChecksPage() {
  return (
    <Page>
      <PageHeader title={t('Nightly checks')} />
      <NightlyChecks />
    </Page>
  );
}
