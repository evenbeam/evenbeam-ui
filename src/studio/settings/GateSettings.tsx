import { metricLabel } from '../../components/release';
import { IntervalLine, TextField } from '../../components/ui';
import { Wilson } from '../../help/Wilson';
import { t } from '../../i18n';
import { formatPercent } from '../../lib/format';
import type { SavedValues } from '../SavedValues';
import type { SettingsProps } from './NodeSettings';
import { SettingsSplit, SliderRow } from './SettingsSplit';

const TIME = 10;

/** The limits of the gate. The right side says how many answers have to be right with these questions. */
export function GateSettings({ node, nodes, edges, values, onChange }: SettingsProps) {
  const { config } = node.data;
  const rates = (config.rates as Record<string, number> | undefined) ?? {};
  const timed = edges.some((edge) => edge.target === node.id && edge.targetHandle === 'latency');
  const seconds = config.p95_max_s as number | null | undefined;
  const names = Object.keys(rates);
  return (
    <SettingsSplit title={t('With your questions')} side={<Needed rates={rates} rows={GateRows.of(nodes, values)} />}>
      {names.map((name) => (
        <SliderRow key={name} label={metricLabel(name)} value={Math.round(rates[name] * 100)} shown={`${Math.round(rates[name] * 100)}%`} note={t('sure of this')} min={10} max={99} step={1} onChange={(value) => onChange({ ...config, rates: { ...rates, [name]: value / 100 } })} />
      ))}
      {(timed || seconds) && <SliderRow label={t('Speed, p95')} value={seconds ?? TIME} shown={`${seconds ?? TIME} s`} note={t('at most')} min={0.5} max={Math.max(60, seconds ?? 0)} step={0.5} onChange={(value) => onChange({ ...config, p95_max_s: value })} />}
      {names.length === 0 && !timed && <p className="text-sm text-ink-muted">{t('Connect a check first. Then its limit is here.')}</p>}
      <details className="rounded-[10px] border border-line bg-canvas/60 px-4 py-3 text-sm">
        <summary className="cursor-pointer text-ink">{t('For experts')}</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <TextField label={t('How sure')} type="number" min={0.51} max={0.99} step={0.01} value={Number(config.confidence ?? 0.95)} onChange={(event) => onChange({ ...config, confidence: Number(event.target.value) })} />
          <TextField label={t('Fewest answers for a rate')} type="number" min={1} value={Number(config.min_n_rate ?? 30)} onChange={(event) => onChange({ ...config, min_n_rate: Number(event.target.value) })} />
          <TextField label={t('Fewest answers for the speed')} type="number" min={1} value={Number(config.min_n_latency ?? 20)} onChange={(event) => onChange({ ...config, min_n_latency: Number(event.target.value) })} />
        </div>
      </details>
    </SettingsSplit>
  );
}

class GateRows {
  /** How many questions the workflow asks; undefined: not known here. */
  static of(nodes: SettingsProps['nodes'], values: SavedValues): number | undefined {
    return values.rows(String(nodes.find((item) => item.data.spec.type === 'dataset_loader')?.data.config.sha256));
  }
}

function Needed({ rates, rows }: { rates: Record<string, number>; rows: number | undefined }) {
  if (!rows) return <p className="text-[13px] text-ink-muted">{t('Choose the questions first. Then this says how many answers have to be right.')}</p>;
  return Object.entries(rates).map(([name, limit]) => {
    const right = Array.from({ length: rows + 1 }, (_, count) => count).find((count) => Wilson.interval(count, rows).lower >= limit);
    if (right === undefined)
      return (
        <p key={name} className="text-[13px] text-link">
          {t('{0}: {1} questions are too few to prove {2}.', metricLabel(name), rows, formatPercent(limit, 0))}
        </p>
      );
    const { lower, upper } = Wilson.interval(right, rows);
    return (
      <div key={name} className="flex flex-col gap-1.5">
        <p className="text-[13px] text-ink-muted">
          <span className="mr-2 text-xl font-semibold text-strong">{t('{0} of {1}', right, rows)}</span>
          {name === 'determinism' ? t('must stay the same') : t('must be right: {0}', metricLabel(name))}
        </p>
        <IntervalLine lower={lower} upper={upper} point={right / rows} threshold={limit} min={Math.min(0.5, limit - 0.1)} tone="pass" label={t('interval {0} to {1}', lower.toFixed(2), upper.toFixed(2))} />
        <p className="text-xs text-ink-muted">{t('{0} right is {1}. The sure part then starts at {2}, just over the limit.', right, formatPercent(right / rows, 0), formatPercent(lower, 0))}</p>
      </div>
    );
  });
}
