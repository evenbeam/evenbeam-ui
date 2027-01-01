import type { ReactNode } from 'react';
import { Change } from '../agent/Change';
import type { MetricPair, MetricValue } from '../api/types';
import { metricLabel } from '../components/release';
import { Table, Td, Th } from '../components/ui';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import type { HeadlineRate } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { RunWords } from './RunWords';

/** Higher is better unless the metric is a time; used for the colour of the change. */
function lowerIsBetter(metric: string): boolean {
  return /( s|_s|latency|seconds)$/.test(metric) || /p50|p95|tokens|cost/.test(metric);
}

function formatValue(metric: string, value: MetricValue | null | undefined): string {
  if (value?.text) return value.text;
  if (typeof value?.value !== 'number') return '–';
  const unit = UNITS.find(([end]) => end.test(metric))?.[1];
  return unit ? formatSeconds(value.value) : Number.isInteger(value.value) ? value.value.toLocaleString() : value.value.toFixed(2);
}

function change(pair: MetricPair): { text: string; tone: 'better' | 'worse' | 'same' | 'none' } {
  const a = pair.a?.value;
  const b = pair.b?.value;
  if (pair.a?.text || pair.b?.text) {
    return pair.a?.text === pair.b?.text ? { text: t('same'), tone: 'same' } : { text: t('changed'), tone: 'none' };
  }
  if (a === null || a === undefined || b === null || b === undefined) return { text: '', tone: 'none' };
  const delta = b - a;
  if (delta === 0) return { text: t('the same'), tone: 'same' };
  const better = lowerIsBetter(pair.metric) ? delta < 0 : delta > 0;
  const tone = better ? 'better' : 'worse';
  if (rateOf(pair.metric, pair.a) && rateOf(pair.metric, pair.b)) {
    const points = Math.round(delta * 100);
    return points === 0 ? { text: t('the same'), tone: 'same' } : { text: Change.points(points), tone };
  }
  if (UNITS.some(([end]) => end.test(pair.metric))) return { text: `${delta > 0 ? '+' : '-'}${formatSeconds(Math.abs(delta))}`, tone };
  return { text: `${delta > 0 ? '+' : ''}${Number.isInteger(delta) ? delta.toLocaleString() : delta.toFixed(2)}`, tone };
}

/** The unit in the name of a value, written after the number. */
const UNITS: [end: RegExp, unit: string][] = [[/( s|_s|latency|seconds)$/, 's']];

/** A value between 0 and 1 with its interval: a bar says it better than digits. */
function rateOf(metric: string, value: MetricValue | null | undefined): HeadlineRate | undefined {
  if (!value || typeof value.value !== 'number' || typeof value.lower !== 'number' || typeof value.upper !== 'number' || value.upper > 1) return undefined;
  return { label: metricLabel(metric), rate: { name: metric, proportion: value.value, lower: value.lower, upper: value.upper, n: value.n ?? 0, k: Math.round(value.value * (value.n ?? 0)) }, check: undefined };
}

function Cell({ metric, value, start }: { metric: string; value: MetricValue | null | undefined; start: number }) {
  const rate = rateOf(metric, value);
  return rate ? <Accuracy rate={rate} start={start} /> : <span className="font-mono">{formatValue(metric, value)}</span>;
}

/** The results of two runs on one scale, with the change from the first to the second (canvas: Compare runs). */
export function CompareTable({ metrics, names }: { metrics: MetricPair[]; names: [ReactNode, ReactNode] }) {
  const start = AccuracyScale.start(metrics.flatMap((pair) => [rateOf(pair.metric, pair.a), rateOf(pair.metric, pair.b)]));
  const many = new Set(metrics.map((pair) => pair.node_id)).size > 1;
  return (
    <Table>
      <thead>
        <tr>
          <Th>{t('Result')}</Th>
          <Th className="w-[32%]">{names[0]}</Th>
          <Th className="w-[32%]">{names[1]}</Th>
          <Th>{t('Difference')}</Th>
        </tr>
      </thead>
      <tbody>
        {metrics.map((pair) => {
          const delta = change(pair);
          return (
            <tr key={`${pair.node_id}/${pair.metric}`}>
              <Td>
                <span className="block text-ink">{RunWords.result(pair.metric)}</span>
                {many && <span className="text-xs text-ink-muted">{pair.node_id}</span>}
              </Td>
              <Td className="pr-6">
                <Cell metric={pair.metric} value={pair.a} start={start} />
              </Td>
              <Td className="pr-6">
                <Cell metric={pair.metric} value={pair.b} start={start} />
              </Td>
              <Td className={cn('whitespace-nowrap', delta.tone === 'better' ? 'text-pass' : delta.tone === 'worse' ? 'text-fail' : 'text-ink-muted')}>{delta.text || '–'}</Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
