import type { LatencySummary, Run } from '../api/types';
import { Card, CardHeader } from '../components/ui';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';

const MOST = 8;
const STEPS = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 30, 60];

/** Answers in groups by their time; the group of the p95 has a colour of its own. */
export class TimeGroups {
  static of(samples: number[], p95: number): { until: number; count: number; p95: boolean }[] {
    const longest = Math.max(...samples, p95);
    const width = STEPS.find((step) => longest / step <= MOST) ?? longest / MOST;
    const groups = Array.from({ length: Math.max(1, Math.ceil(longest / width)) }, (_, index) => ({ until: (index + 1) * width, count: 0, p95: false }));
    const at = (seconds: number) => groups[Math.min(groups.length - 1, Math.max(0, Math.ceil(seconds / width) - 1))];
    samples.forEach((seconds) => (at(seconds).count += 1));
    at(p95).p95 = true;
    return groups;
  }

  /** The time of every answer, as the run kept it. */
  static samples(run: Run | undefined): number[] {
    const outputs = run?.nodes.filter((node) => !node.node_id.startsWith('baseline_')).map((node) => (node.outputs as Record<string, { samples_s?: number[] }> | null)?.latency?.samples_s);
    return outputs?.find((samples) => samples?.length) ?? [];
  }
}

/** How long the answers took, as a picture (canvas: Gate). */
export function AnswerTimes({ latency, run }: { latency: LatencySummary; run: Run | undefined }) {
  const samples = TimeGroups.samples(run);
  const groups = TimeGroups.of(samples, latency.p95);
  const most = Math.max(1, ...groups.map((group) => group.count));
  return (
    <Card className="flex flex-col">
      <CardHeader title={t('Time of the answers')} note={`p50 ${formatSeconds(latency.p50)} · p95 ${formatSeconds(latency.p95)}`} />
      {samples.length === 0 ? (
        <p className="px-[18px] pb-4 text-[13px] text-ink-muted">{t('The run kept no single times.')}</p>
      ) : (
        <div role="img" aria-label={t('Most answers take {0}, the slow ones {1}.', formatSeconds(latency.p50), formatSeconds(latency.p95))} className="eb-art-play flex flex-1 items-end gap-1 px-[18px] pb-4">
          {groups.map((group) => (
            <span key={group.until} className="flex flex-1 flex-col items-center gap-1 text-xs text-ink-muted">
              <span className="text-ink">{group.count || ''}</span>
              <span className={cn('eb-art-rise w-full rounded-t-[3px]', group.p95 ? 'bg-primary-400' : 'bg-nd-bg')} style={{ height: Math.max(2, (group.count / most) * 92) }} />
              <span className="whitespace-nowrap">{Number(group.until.toFixed(2))} s</span>
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}
