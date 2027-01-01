import { useState, type FormEvent } from 'react';
import { useRemoveProvider, useRemoveProviderKey, useSetProviderKey } from '../api/platform';
import { useProviderAccess, useSetAllowlist, useSetPrices } from '../api/queries';
import type { PriceList, ProviderReport, ProviderStatus } from '../api/types';
import { Button, ErrorState, Modal, TextField, useToast, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { ProviderModels } from './ProviderForms';
import { ProviderProjects } from './ProviderProjects';

interface ProviderWindowProps {
  provider: ProviderStatus;
  report: ProviderReport;
  prices: PriceList | undefined;
  onClose: () => void;
}

/** All of one provider: its key, models, price, projects and if requests may go there (canvas: Provider). */
export function ProviderWindow({ provider, report, prices, onClose }: ProviderWindowProps) {
  const toast = useToast();
  const saveKey = useSetProviderKey();
  const removeKey = useRemoveProviderKey();
  const savePrices = useSetPrices();
  const allow = useSetAllowlist();
  const remove = useRemoveProvider();
  const access = useProviderAccess();
  const old = prices?.prices.find((item) => item.provider === provider.name);
  const [key, setKey] = useState('');
  const [input, setInput] = useState(String(old?.input_per_million ?? 0));
  const [output, setOutput] = useState(String(old?.output_per_million ?? 0));
  const [reason, setReason] = useState('');
  const allowed = report.allowlist.includes(provider.host);
  const priced = Number(input) !== (old?.input_per_million ?? 0) || Number(output) !== (old?.output_per_million ?? 0);
  const valid = Number(input) >= 0 && Number(output) >= 0 && (!key.trim() || key.trim().length >= 8);
  const error = saveKey.error ?? removeKey.error ?? savePrices.error ?? allow.error ?? remove.error;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      if (key.trim()) await saveKey.mutateAsync({ name: provider.name, key: key.trim() });
      if (priced) {
        const others = (prices?.prices ?? []).filter((item) => item.provider !== provider.name);
        await savePrices.mutateAsync({ prices: [...others, { provider: provider.name, input_per_million: Number(input), output_per_million: Number(output) }] });
      }
    } catch {
      // The window shows the error and stays open.
      return;
    }
    toast(t('Saved, in use now.'), 'success');
    onClose();
  };
  const turn = () =>
    allow.mutate(
      { allowlist: allowed ? report.allowlist.filter((host) => host !== provider.host) : [...report.allowlist, provider.host], reason: reason.trim() },
      { onSuccess: () => toast(allowed ? t('{0} is blocked.', provider.name) : t('{0} is allowed.', provider.name), 'success') },
    );
  return (
    <Modal size="md" title={provider.name} note={provider.local ? provider.host : allowed ? t('{0}, allowed', provider.host) : t('{0}, blocked', provider.host)} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <TextField
            label={t('API key')}
            type="password"
            autoComplete="off"
            value={key}
            placeholder={provider.key_set ? t('set, write a new one to replace it') : undefined}
            onChange={(event) => setKey(event.target.value)}
            hint={t('It is encrypted. Nobody can read it again.')}
          />
          {provider.key_source === 'app' && (
            <span>
              <Button size="sm" variant="ghost" busy={removeKey.isPending} onClick={() => removeKey.mutate(provider.name, { onSuccess: () => toast(t('The key is gone.'), 'success') })}>
                {t('Remove the key')}
              </Button>
            </span>
          )}
        </div>
        <ProviderModels provider={provider} report={report} />
        {!provider.local && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t('Price in, 1M tokens')} type="number" min={0} step="any" value={input} onChange={(event) => setInput(event.target.value)} />
            <TextField label={t('Price out, 1M tokens')} type="number" min={0} step="any" value={output} onChange={(event) => setOutput(event.target.value)} />
          </div>
        )}
        {access.data && <ProviderProjects provider={provider.name} projects={access.data.find((item) => item.provider === provider.name)?.projects ?? null} />}
        {!provider.local && provider.host && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <TextField label={t('Reason (audit log, optional)')} value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
            </div>
            <Button busy={allow.isPending} aria-label={allowed ? t('Block {0}', provider.name) : t('Allow {0}', provider.name)} onClick={turn}>
              {allowed ? t('Block') : t('Allow')}
            </Button>
          </div>
        )}
        {error && <ErrorState error={error} />}
        <WindowFoot
          left={
            provider.added ? (
              <Button variant="ghost" busy={remove.isPending} aria-label={t('Remove {0}', provider.name)} onClick={() => remove.mutate(provider.name, { onSuccess: onClose })}>
                {t('Remove the provider')}
              </Button>
            ) : undefined
          }
          onCancel={onClose}
        >
          <Button type="submit" variant="primary" disabled={!valid || (!key.trim() && !priced)} busy={saveKey.isPending || savePrices.isPending}>
            {t('Save')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
