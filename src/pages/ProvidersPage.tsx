import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useOllama, useSetEgressMode } from '../api/platform';
import { usePrices, useProviderAccess, useProviders } from '../api/queries';
import type { PriceList, ProviderReport, ProviderStatus } from '../api/types';
import { Button, Card, CardHeader, ErrorState, PageHeader, Segmented, Spinner, StateBar, StateChip, Table, Td, Th, useToast } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { OllamaWindow } from '../operate/OllamaWindow';
import { OtherAddresses } from '../operate/OtherAddresses';
import { AddProviderWindow } from '../operate/ProviderForms';
import { ProviderWindow } from '../operate/ProviderWindow';

/** The model providers, where requests may go, and the other addresses (canvas: Providers). */
export function ProvidersPage() {
  const providers = useProviders();
  const prices = usePrices();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const edited = providers.data?.providers.find((provider) => provider.name === editing);
  return (
    <Page>
      <PageHeader
        title={t('Providers')}
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus aria-hidden className="size-4" /> {t('Add a provider')}
          </Button>
        }
      />
      {providers.error ? (
        <ErrorState error={providers.error} />
      ) : providers.isPending ? (
        <Spinner />
      ) : (
        <>
          <ModeBar report={providers.data} />
          <ProvidersCard report={providers.data} prices={prices.data} onOpen={setEditing} />
          <OtherAddresses />
        </>
      )}
      {prices.error && <ErrorState error={prices.error} />}
      {adding && (
        <AddProviderWindow
          onClose={() => setAdding(false)}
          onDone={(name) => {
            setAdding(false);
            setEditing(name);
          }}
        />
      )}
      {providers.data && edited && (edited.local && !edited.added ? <OllamaWindow onClose={() => setEditing(null)} /> : <ProviderWindow key={edited.name} provider={edited} report={providers.data} prices={prices.data} onClose={() => setEditing(null)} />)}
    </Page>
  );
}

/** May a request leave this machine at all? */
function ModeBar({ report }: { report: ProviderReport }) {
  const setMode = useSetEgressMode();
  const toast = useToast();
  const localOnly = report.egress_mode === 'local-only';
  return (
    <StateBar
      label={t('State')}
      state={localOnly ? t('LOCAL ONLY') : t('ALLOWLIST')}
      tone="good"
      line={localOnly ? t('No request leaves this machine. Remote models, your own check service and messages stop.') : t('Only the addresses on this page can be reached. A new address needs an admin.')}
    >
      {report.egress_locked ? (
        <span className="text-ink-muted">{t('The installation keeps this setting (EGRESS_LOCKED).')}</span>
      ) : (
        <Segmented
          label={t('Traffic')}
          value={report.egress_mode}
          options={[
            { value: 'local-only', label: t('Nothing leaves') },
            { value: 'allowlist', label: t('Allowlist') },
          ]}
          onChange={(mode) => setMode.mutate(mode as 'local-only' | 'allowlist', { onSuccess: () => toast(t('Saved, in use now.'), 'success'), onError: (error) => toast(error.message, 'error') })}
        />
      )}
    </StateBar>
  );
}

function ProvidersCard({ report, prices, onOpen }: { report: ProviderReport; prices: PriceList | undefined; onOpen: (name: string) => void }) {
  const limits = new Map((useProviderAccess().data ?? []).map((item) => [item.provider, item.projects ?? null]));
  const ollama = useOllama().data;
  const localOnly = report.egress_mode === 'local-only';
  const priceOf = (name: string) => {
    const price = prices?.prices.find((item) => item.provider === name);
    return price && (price.input_per_million || price.output_per_million) ? `${price.input_per_million} / ${price.output_per_million}` : null;
  };
  const modelsOf = (provider: ProviderStatus) => (provider.local && !provider.added ? ollama?.found.find((server) => server.url === ollama.url)?.models.length : report.models?.filter((model) => model.provider === provider.name).length);
  const usedBy = (name: string) => {
    const projects = limits.get(name) ?? null;
    if (projects === null) return t('every project');
    return projects.length === 0 ? t('no project') : projects.length === 1 ? projects[0] : t('{0} projects', projects.length);
  };
  return (
    <Card aria-label={t('Providers')} className="overflow-hidden">
      <CardHeader title={t('Model providers')} />
      <Table>
        <thead>
          <tr>
            <Th>{t('Provider')}</Th>
            <Th>{t('Key')}</Th>
            <Th>{t('Traffic')}</Th>
            <Th>{t('Models')}</Th>
            <Th>{t('Price in / out, 1M')}</Th>
            <Th>{t('Used by')}</Th>
            <Th>
              <span className="sr-only">{t('Actions')}</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {report.providers.map((provider) => {
            const open = provider.allowed && !localOnly;
            const noKey = (provider.key_env || provider.added) && !provider.key_set;
            return (
              <tr key={provider.name}>
                <Td>
                  <span className="block font-semibold text-strong">{provider.name}</span>
                  <span className="block text-xs text-ink-muted">{provider.local && !provider.added ? t('on this computer') : provider.host || provider.kind}</span>
                </Td>
                <Td>
                  {!provider.key_env && !provider.added ? (
                    <span className="text-ink-muted">{t('not needed')}</span>
                  ) : (
                    <span className={provider.key_set ? undefined : 'text-link'}>{!provider.key_set ? t('not set') : provider.key_source === 'app' ? t('set in the app') : t('set in .env')}</span>
                  )}
                </Td>
                <Td>
                  {provider.local && !provider.added && ollama ? (
                    <StateChip tone={ollama.connected ? 'good' : 'bad'}>{ollama.connected ? t('ANSWERS') : t('NO ANSWER')}</StateChip>
                  ) : (
                    <StateChip tone={provider.local || open ? 'good' : 'none'}>{provider.local ? t('LOCAL') : open ? t('ALLOWED') : t('BLOCKED')}</StateChip>
                  )}
                </Td>
                <Td>{modelsOf(provider) ?? '–'}</Td>
                <Td>{provider.local ? t('free') : (priceOf(provider.name) ?? <span className="text-ink-muted">{t('not set')}</span>)}</Td>
                <Td className="text-ink-soft">{usedBy(provider.name)}</Td>
                <Td className="text-right">
                  <Button size="sm" aria-label={noKey ? t('Add a key for {0}', provider.name) : t('Open {0}', provider.name)} onClick={() => onOpen(provider.name)}>
                    {noKey ? t('Add key') : t('Open')}
                  </Button>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
