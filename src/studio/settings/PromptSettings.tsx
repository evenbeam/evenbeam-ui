import { useAssetRows, useAssets } from '../../api/queries';
import { SelectField, TextAreaField } from '../../components/ui';
import { t } from '../../i18n';
import { NodeData } from '../NodeData';
import type { SettingsProps } from './NodeSettings';
import { SettingsSplit } from './SettingsSplit';

/** About four letters are one token. */
const LETTERS = 4;

/** What the model is told. The right side shows it with the first row filled in. */
export function PromptSettings({ node, nodes, project, values, onChange }: SettingsProps) {
  const { config } = node.data;
  const saved = values.for('prompt_template');
  const using = values.chosen('prompt_template', config);
  const system = String(config.system ?? '');
  const template = String(config.template ?? '');
  const sha = nodes.find((item) => item.data.spec.type === 'dataset_loader')?.data.config.sha256;
  const asset = useAssets('dataset', project).data?.find((item) => item.latest?.sha256 === sha);
  const row = useAssetRows(asset?.id ?? null, asset?.latest?.number ?? null).data?.rows[0] as Record<string, unknown> | undefined;
  const filled = Object.entries(row ?? {}).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, NodeData.text(value)), template);
  return (
    <SettingsSplit
      title={row ? t('What the model reads, row 1') : t('What the model reads')}
      side={
        <>
          <div className="max-h-64 overflow-y-auto rounded-[10px] border border-line bg-canvas px-4 py-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-ink-soft">
            {system && <p className="mb-3">{system}</p>}
            <p className="w-fit rounded bg-[#3b1f5c] px-1.5 py-0.5 text-[#e9d5ff]">{filled || ' '}</p>
          </div>
          <p className="text-[13px] text-ink-muted">{t('about {0} tokens for each question', Math.ceil((system.length + filled.length) / LETTERS))}</p>
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <SelectField search label={t('Saved prompt')} value={using?.key ?? ''} onChange={(event) => onChange({ ...config, ...saved.find((item) => item.key === event.target.value)?.config })}>
          {!using && <option value="">{config.name ? t('{0}, changed here', String(config.name)) : t('choose')}</option>}
          {saved.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </SelectField>
        <TextAreaField label={t('Template')} rows={2} className="min-h-9" value={template} onChange={(event) => onChange({ ...config, template: event.target.value })} />
      </div>
      <TextAreaField label={t('System prompt')} rows={5} value={system} onChange={(event) => onChange({ ...config, system: event.target.value })} />
    </SettingsSplit>
  );
}
