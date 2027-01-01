import { Play } from 'lucide-react';
import { Link } from 'react-router';
import { useFleet } from '../../api/queries';
import { ModelPlace, useModelPlace } from '../../agent/ModelPlace';
import { headlineRate } from '../../components/release';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Facts, type Fact } from '../../components/ui';
import { t } from '../../i18n';
import { ModelSelect } from '../../labs/ModelSelect';
import { formatPercent, formatSeconds } from '../../lib/format';
import { cn } from '../../lib/utils';
import { useEstimate } from '../../spend/api';
import { useDebounced } from '../useDebounced';
import type { SettingsProps } from './NodeSettings';
import { SettingsSplit, SliderRow } from './SettingsSplit';

/** Which model answers, how free it is and how long it may write. */
export function ModelSettings({ node, project, workflow, onChange }: SettingsProps) {
  const { config } = node.data;
  const alias = String(config.alias ?? '');
  const temperature = Number(config.temperature ?? 0);
  const longest = Number(config.max_tokens ?? 512);
  return (
    <SettingsSplit title={t('About this model')} side={<About alias={alias} project={project} workflow={workflow} />}>
      <ModelSelect value={alias} empty={t('choose a model')} onChange={(model) => onChange({ ...config, alias: model, model: '' })} />
      <SliderRow label={t('Temperature')} value={temperature} shown={temperature.toFixed(1)} note={temperature === 0 ? t('the same each time') : temperature < 0.8 ? t('a little free') : t('very free')} min={0} max={2} step={0.1} onChange={(value) => onChange({ ...config, temperature: value })} />
      <SliderRow label={t('Longest answer')} value={Math.min(longest, 4096)} shown={String(longest)} note={t('tokens')} min={16} max={4096} step={16} onChange={(value) => onChange({ ...config, max_tokens: value })} />
    </SettingsSplit>
  );
}

function About({ alias, project, workflow }: { alias: string; project: string; workflow: SettingsProps['workflow'] }) {
  const place = useModelPlace(alias, project);
  const fleet = useFleet();
  const estimate = useEstimate(project, useDebounced(alias ? { workflow } : null, 600));
  const asleep = estimate.data?.models.find((item) => item.model === alias)?.asleep;
  if (!alias) return <p className="text-[13px] text-ink-muted">{t('Choose a model first.')}</p>;
  const gates = (fleet.data ?? []).filter((entry) => entry.model === alias && entry.gate?.summary).map((entry) => ({ entry, summary: entry.gate!.summary! }));
  const times = gates.flatMap(({ summary }) => (summary.latency ? [summary.latency.p50] : []));
  const best = gates.map(({ entry, summary }) => ({ entry, rate: headlineRate(summary, 'match', 'schema_valid', 'security_recall') })).filter((item) => item.rate).sort((a, b) => b.rate!.proportion - a.rate!.proportion)[0];
  const facts: Fact[] = [
    { name: t('Runs on'), value: <ModelPlace place={place} /> },
    ...(asleep != null ? [{ name: t('Now'), value: asleep ? t('sleeps') : t('awake'), end: asleep && t('the first answer waits') }] : []),
    ...(times.length ? [{ name: t('Usual time'), value: formatSeconds(times.reduce((sum, time) => sum + time, 0) / times.length) }] : []),
    { name: t('Price'), value: place?.local ? t('free') : t('by the provider'), end: place?.local && t('this computer') },
    ...(best ? [{ name: t('Best here'), value: formatPercent(best.rate!.proportion, 0), end: `${best.entry.agent} v${best.entry.number}` }] : []),
  ];
  return (
    <>
      <Facts facts={facts} />
      <Link to="/try" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
        <Play aria-hidden className="size-4" /> {t('Try one question')}
      </Link>
    </>
  );
}
