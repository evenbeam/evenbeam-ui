import { useState } from 'react';
import { Link } from 'react-router';
import { useAsset, useAssets, useSaveGateSettings } from '../api/queries';
import type { Agent, GateSettingsView } from '../api/types';
import { Button, ErrorState, Modal, SearchBox, SelectField, useToast, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';

/** Which dataset of the project the gates of the agent ask. */
export function ChooseDataset({ agent, settings, onClose }: { agent: Agent; settings: GateSettingsView; onClose: () => void }) {
  const assets = (useAssets('dataset', agent.project).data ?? []).filter((asset) => asset.latest);
  const save = useSaveGateSettings(agent.project, agent.slug);
  const toast = useToast();
  const now = settings.settings.dataset ?? settings.dataset?.split('@')[0] ?? '';
  const [name, setName] = useState(now || assets[0]?.name || '');
  const [search, setSearch] = useState('');
  // Without a number each gate reads the official version, else the newest.
  const [version, setVersion] = useState<number | null>(settings.settings.dataset_version_id ?? null);
  const chosen = assets.find((asset) => asset.name === name);
  const history = useAsset(chosen?.id ?? null).data?.history ?? [];
  const same = name === now && version === (settings.settings.dataset_version_id ?? null);
  const shown = assets.filter((asset) => [asset.name, asset.description].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const submit = () =>
    save.mutate(
      { ...settings.settings, dataset: version === null ? name : null, dataset_version_id: version },
      {
        onSuccess: () => {
          toast(t('The gates of {0} ask {1} now.', agent.slug, name), 'success');
          onClose();
        },
      },
    );
  return (
    <Modal size="md" title={t('Questions of {0}', agent.slug)} note={settings.required_fields.length ? t('The gate needs the fields {0}.', settings.required_fields.join(', ')) : undefined} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {assets.length > 5 && <SearchBox label={t('Find a dataset')} value={search} onChange={setSearch} />}
        <div role="radiogroup" aria-label={t('Dataset')} className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
          {shown.map((asset) => (
            <label key={asset.id} className={cn('flex cursor-pointer items-center gap-3 rounded-[10px] border bg-canvas px-3.5 py-2.5 text-[13px]', asset.name === name ? 'border-primary-500' : 'border-line hover:border-line-strong')}>
              <input type="radio" name="dataset" value={asset.name} checked={asset.name === name} onChange={() => (setName(asset.name), setVersion(null))} className="accent-[#f59e0b]" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold text-strong">{asset.name}</span>
                <span className="truncate text-xs text-ink-muted">{[asset.description, asset.latest && formatAgo(asset.latest.created_at)].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="text-xs text-ink-muted">{t('{0} rows', asset.latest?.rows ?? 0)}</span>
            </label>
          ))}
          {assets.length === 0 && <p className="text-[13px] text-ink-muted">{t('This project has no dataset yet.')}</p>}
        </div>
        {history.length > 1 && (
          <SelectField label={t('Dataset version')} value={version ?? ''} onChange={(event) => setVersion(Number(event.target.value) || null)} hint={t('The official version follows a new golden set. The nightly check sees the change.')}>
            <option value="">{t('Official, else latest')}</option>
            {history.map((item) => (
              <option key={item.id} value={item.id}>
                v{item.number} · {t('{0} rows', item.rows ?? 0)}
                {item.note ? ` · ${item.note}` : ''}
              </option>
            ))}
          </SelectField>
        )}
        {save.error && <ErrorState error={save.error} />}
        <WindowFoot onCancel={onClose}>
          <Link to={`/datasets/new?for=${agent.project}/${agent.slug}`} className="self-center px-2 text-[13px] text-link hover:underline">
            {t('Upload a file')}
          </Link>
          <Button variant="primary" busy={save.isPending} disabled={!name || same} onClick={submit}>
            {t('Use these questions')}
          </Button>
        </WindowFoot>
      </div>
    </Modal>
  );
}
