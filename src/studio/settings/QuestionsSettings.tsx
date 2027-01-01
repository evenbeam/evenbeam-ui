import { Check, Plus, TriangleAlert, X } from 'lucide-react';
import { Link } from 'react-router';
import { useAssetRows, useAssets } from '../../api/queries';
import { SelectField, SelectInput, Table, Td, Th } from '../../components/ui';
import { DataPath } from '../../data/DataPath';
import { t } from '../../i18n';
import { NodeData } from '../NodeData';
import { QuestionsCheck } from '../QuestionsCheck';
import type { SettingsProps } from './NodeSettings';
import { SettingsSplit } from './SettingsSplit';

const FIRST = 3;

/** Which questions the run asks, where the right answer is, and what the prompt may use. */
export function QuestionsSettings({ node, nodes, project, values, onChange }: SettingsProps) {
  const { config } = node.data;
  const assets = useAssets('dataset', project);
  const asset = assets.data?.find((item) => item.latest?.sha256 === config.sha256);
  const rows = useAssetRows(asset?.id ?? null, asset?.latest?.number ?? null);
  const saved = values.for('dataset_loader');
  const using = values.chosen('dataset_loader', config);
  const columns = asset?.latest?.fields ?? [];
  const expected = (config.expected_field as string | null | undefined) ?? '';
  const chosen = (config.fields as string[] | undefined) ?? [];
  const open = columns.filter((name) => name !== expected && name !== config.id_field);
  const fields = chosen.length ? chosen : open;
  const gate = nodes.find((item) => item.data.spec.type === 'gate')?.data.config;
  const { least, strictest } = QuestionsCheck.needs(gate, nodes.find((item) => item.data.spec.type === 'compare_paired')?.data.config);
  const count = asset?.latest?.rows ?? undefined;
  const shown = [fields[0], expected].filter((name): name is string => Boolean(name));
  return (
    <SettingsSplit
      title={t('First rows')}
      side={
        asset ? (
          <>
            <div className="overflow-hidden rounded-[10px] border border-line">
              <Table>
                <thead>
                  <tr>
                    {shown.map((name) => (
                      <Th key={name}>{name}</Th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(rows.data?.rows ?? []).slice(0, FIRST).map((row, index) => (
                    <tr key={index}>
                      {shown.map((name) => (
                        <Td key={name} className="align-top text-xs">
                          <span className="line-clamp-2">{NodeData.text((row as Record<string, unknown>)[name])}</span>
                        </Td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
            {count !== undefined && gate && (
              <p className="flex items-start gap-2 text-[13px] text-ink">
                {count >= least ? <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-done" /> : <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-link" />}
                {count >= least ? t('{0} rows, enough to prove {1}%', count, Math.round(strictest * 100)) : t('{0} rows, the gate needs {1}', count, least)}
              </p>
            )}
          </>
        ) : (
          <p className="text-[13px] text-ink-muted">
            {t('Choose a dataset of the project.')}{' '}
            <Link to={DataPath.newDataset()} className="text-link hover:underline">
              {t('Add questions')}
            </Link>
          </p>
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField search label={t('Dataset')} value={using?.key ?? ''} onChange={(event) => onChange({ ...config, ...saved.find((item) => item.key === event.target.value)?.config })}>
          {!using && <option value="">{config.name ? `${String(config.name)}@${String(config.version ?? '')}` : t('choose')}</option>}
          {saved.map((item) => (
            <option key={item.key} value={item.key} data-line={t('{0} rows', values.rows(String(item.config.sha256)) ?? 0)}>
              {item.label}
            </option>
          ))}
        </SelectField>
        <SelectField label={t('The right answer is in')} value={expected} onChange={(event) => onChange({ ...config, expected_field: event.target.value || null })}>
          <option value="">{t('no field')}</option>
          {[...new Set([...columns, ...(expected ? [expected] : [])])].map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm text-ink">{t('The prompt can use')}</span>
        <span className="flex flex-wrap items-center gap-2">
          {fields.map((name) => (
            <span key={name} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line-strong px-2.5 font-mono text-[13px] text-link">
              {`{${name}}`}
              {chosen.length > 1 && (
                <button type="button" aria-label={t('Without {0}', name)} onClick={() => onChange({ ...config, fields: chosen.filter((item) => item !== name) })} className="text-ink-muted hover:text-fail">
                  <X aria-hidden className="size-3.5" />
                </button>
              )}
            </span>
          ))}
          {open.some((name) => !fields.includes(name)) && (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted">
              <Plus aria-hidden className="size-4" />
              <SelectInput label={t('Add a field')} value="" onChange={(event) => event.target.value && onChange({ ...config, fields: [...fields, event.target.value] })}>
                <option value="">{t('Add a field')}</option>
                {open
                  .filter((name) => !fields.includes(name))
                  .map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
              </SelectInput>
            </span>
          )}
        </span>
        <span className="text-xs text-ink-muted">{t('The right answer never goes to the model.')}</span>
      </div>
    </SettingsSplit>
  );
}
