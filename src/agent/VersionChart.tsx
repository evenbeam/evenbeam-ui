import type { Version } from '../api/types';
import { Card } from '../components/ui';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import type { VersionResults } from './VersionResults';

const HEIGHT = 200;
const WIDTH = 560;
const LEFT = 44;
const TOP = 14;
const BOTTOM = 30;
const SHOWN = 8;

/** How the accuracy moved from version to version, with the 95% interval of each (canvas: Agent). */
export function VersionChart({ versions, results, selected, onChoose }: { versions: Version[]; results: VersionResults; selected: number; onChoose: (number: number) => void }) {
  const points = [...versions]
    .sort((a, b) => a.number - b.number)
    .flatMap((version) => {
      const found = results.rate(version.number);
      return found ? [{ version, ...found }] : [];
    })
    .slice(-SHOWN);
  // One result has nothing to compare with: a line says it, not a chart.
  if (points.length < 2) return <OneResult results={results} number={points[0]?.version.number} />;
  const limit = points.at(-1)?.check?.threshold ?? undefined;
  const lowest = Math.min(0.4, ...points.map((point) => point.rate.lower), limit ?? 1);
  const from = Math.max(0, Math.floor(lowest * 5) / 5);
  const y = (value: number) => TOP + (1 - (value - from) / (1 - from)) * (HEIGHT - TOP - BOTTOM);
  const x = (index: number) => LEFT + ((index + 0.5) * (WIDTH - LEFT - 12)) / points.length;
  const ticks = Array.from({ length: Math.round((1 - from) / 0.2) + 1 }, (_, index) => from + index * 0.2);
  return (
    <Card className="flex flex-col px-[18px] py-[15px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-strong">{t('Accuracy from version to version')}</h2>
        <span className="text-xs text-ink-muted">{t('the bar is the 95% interval')}</span>
      </div>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="mt-2 max-h-[300px] w-full text-xs" role="group" aria-label={t('Accuracy from version to version')}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={WIDTH - 4} y1={y(tick)} y2={y(tick)} className="stroke-line" />
              <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end" className="fill-ink-muted text-[11px]">
                {Math.round(tick * 100)}%
              </text>
            </g>
          ))}
          <polyline points={points.map((point, index) => `${x(index)},${y(point.rate.proportion)}`).join(' ')} className="fill-none stroke-ink-muted" strokeWidth="1.5" />
          {limit !== undefined && (
            <g>
              <line x1={LEFT} x2={WIDTH - 4} y1={y(limit)} y2={y(limit)} stroke="#ef4444" strokeWidth="1.5" />
              <text x={WIDTH - 6} y={y(limit) - 6} textAnchor="end" className="fill-fail text-[11px]">
                {t('limit {0}%', Math.round(limit * 100))}
              </text>
            </g>
          )}
          {points.map(({ version, rate, check }, index) => {
            const low = check?.threshold != null && rate.lower < check.threshold;
            const label = t('v{0}: {1}%, interval {2}% to {3}%', version.number, Math.round(rate.proportion * 100), Math.round(rate.lower * 100), Math.round(rate.upper * 100));
            const chosen = version.number === selected;
            return (
              <g key={version.number} role="button" tabIndex={0} aria-label={label} aria-pressed={chosen} className="group cursor-pointer outline-none" onClick={() => onChoose(version.number)} onKeyDown={(event) => event.key === 'Enter' && onChoose(version.number)}>
                <title>{label}</title>
                <rect x={x(index) - 30} y={TOP} width="60" height={HEIGHT - TOP} className="fill-transparent group-hover:fill-raised/40 group-focus-visible:fill-raised/60" rx="8" />
                <rect x={x(index) - 4} y={y(rate.upper)} width="8" height={Math.max(4, y(rate.lower) - y(rate.upper))} rx="4" className={cn('eb-art-grow-y', low ? 'fill-fail-bar' : 'fill-pass-bar')} />
                <circle cx={x(index)} cy={y(rate.proportion)} r="6" fill="#fff" stroke="rgb(0 0 0 / .25)" />
                <text x={x(index) - 12} y={y(rate.proportion) + 14} textAnchor="end" className="fill-strong text-[13px] font-bold">
                  {Math.round(rate.proportion * 100)}%
                </text>
                <text x={x(index)} y={HEIGHT - 8} textAnchor="middle" className={cn('text-[11px]', chosen ? 'fill-strong font-semibold' : 'fill-ink-muted')}>
                  {version.stage === 'production' ? t('v{0} · live', version.number) : `v${version.number}`}
                </text>
              </g>
            );
          })}
        </svg>
    </Card>
  );
}

/** The accuracy of the only measured version, as high as its one line. */
function OneResult({ results, number }: { results: VersionResults; number: number | undefined }) {
  const found = number === undefined ? undefined : results.rate(number);
  return (
    <Card className="flex flex-wrap items-center gap-x-6 gap-y-2 self-start px-[18px] py-[15px]">
      <h2 className="text-sm font-semibold text-strong">{number === undefined ? t('Accuracy') : t('Accuracy of v{0}', number)}</h2>
      {found ? (
        <div className="min-w-60 flex-1">
          <Accuracy rate={found} start={AccuracyScale.start([found])} none="–" />
        </div>
      ) : (
        <p className="text-[13px] text-ink-muted">{t('The first gate measures it.')}</p>
      )}
    </Card>
  );
}
