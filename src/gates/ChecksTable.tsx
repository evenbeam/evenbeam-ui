import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { CheckSummary, GateSummary } from '../api/types';
import { checkRule, metricLabel, rateOf } from '../components/release';
import { Button, Card, CardHeader, Facts, IntervalLine, Modal, Table, Td, Th, VerdictBadge, WindowFoot, type Fact } from '../components/ui';
import { AccuracyScale } from '../fleet/Accuracy';
import { Wilson } from '../help/Wilson';
import { t } from '../i18n';
import { formatPercent, formatSeconds } from '../lib/format';
import { Change } from '../agent/Change';
import { CHECKS } from './checks';

interface ChecksTableProps {
  summary: GateSummary;
  version: string;
  /** The suite and the model. */
  note: string;
  /** Goes to the wrong questions. */
  onWrong?: () => void;
}

/** The checks of a gate, one line for each; a click tells how it was calculated (canvas: Gate). */
export function ChecksTable({ summary, version, note, onWrong }: ChecksTableProps) {
  const [open, setOpen] = useState<CheckSummary | null>(null);
  const start = AccuracyScale.start(summary.checks.map((check) => ({ label: '', check, rate: rateOf(summary, check)! })).filter((item) => item.rate && item.check.kind === 'rate'));
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Checks')} note={note} />
      <Table>
        <thead>
          <tr>
            <Th className="pl-[18px]">{t('Check')}</Th>
            <Th>{t('Result of {0}', version)}</Th>
            <Th className="w-2/5">{t('95% interval and limit')}</Th>
            <Th>{t('Result')}</Th>
          </tr>
        </thead>
        <tbody>
          {summary.checks.map((check) => (
            <tr key={check.name} className="cursor-pointer transition-colors hover:bg-raised/40" onClick={(event) => !(event.target as HTMLElement).closest('button') && setOpen(check)}>
              <Td className="py-2.5 pl-[18px]">
                <button type="button" onClick={() => setOpen(check)} className="text-left font-semibold text-strong hover:underline">
                  {metricLabel(check.name)}
                </button>
                <span className="block text-xs text-ink-muted">{checkRule(check)}</span>
              </Td>
              <Td className="whitespace-nowrap">
                <CheckFigure summary={summary} check={check} />
              </Td>
              <Td className="pr-5">
                <CheckBar summary={summary} check={check} start={start} />
              </Td>
              <Td>
                <VerdictBadge verdict={check.verdict} />
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {open && <CheckWindow summary={summary} check={open} start={start} onClose={() => setOpen(null)} onWrong={open.name === 'match' ? onWrong : undefined} />}
    </Card>
  );
}

export function CheckFigure({ summary, check }: { summary: GateSummary; check: CheckSummary }) {
  const rate = check.kind === 'rate' ? rateOf(summary, check) : undefined;
  if (rate)
    return (
      <>
        <span className="text-ink">{formatPercent(rate.proportion)}</span>
        <span className="block text-xs text-ink-muted">{t('{0} of {1}', rate.k, rate.n)}</span>
      </>
    );
  if (check.kind === 'latency') return <span className="font-mono text-ink">{summary.latency ? formatSeconds(summary.latency.p95) : '–'}</span>;
  if (check.kind === 'paired' && check.difference != null) return <span className="text-ink">{Change.points(Math.round(check.difference * 100))}</span>;
  return <>{check.observed == null ? '–' : check.observed.toFixed(3)}</>;
}

export function CheckBar({ summary, check, start }: { summary: GateSummary; check: CheckSummary; start: number }) {
  const rate = check.kind === 'rate' ? rateOf(summary, check) : undefined;
  const tone = check.verdict === 'PASS' ? 'pass' : check.verdict === 'FAIL' ? 'fail' : 'nd';
  if (rate) return <IntervalLine lower={rate.lower} upper={rate.upper} point={rate.proportion} threshold={check.threshold} min={start} tone={tone} label={t('interval {0} to {1}', rate.lower.toFixed(2), rate.upper.toFixed(2))} />;
  if (check.kind === 'latency' && summary.latency && check.threshold)
    return (
      <span role="img" aria-label={checkRule(check)} className="block h-2 w-full overflow-hidden rounded bg-track">
        <span className={`eb-art-grow block h-2 rounded ${tone === 'pass' ? 'bg-pass-bar' : 'bg-fail-bar'}`} style={{ width: `${Math.min(100, (summary.latency.p95 / check.threshold) * 100)}%` }} />
      </span>
    );
  if (check.kind === 'paired' && check.difference != null && check.threshold != null) {
    // The lower end of the difference has to stay over the margin.
    const lower = check.observed ?? check.difference;
    const edge = Math.max(0.1, Math.abs(lower), Math.abs(check.difference), Math.abs(check.threshold)) * 1.15;
    const at = (value: number) => (value + edge) / (2 * edge);
    const limit = at(-Math.abs(check.threshold));
    return <IntervalLine lower={at(lower)} upper={at(Math.max(lower, 2 * check.difference - lower))} point={at(check.difference)} threshold={limit} min={0} tone={tone} label={t('from {0} to {1} points', Math.round(lower * 100), Math.round(Math.max(lower, 2 * check.difference - lower) * 100))} />;
  }
  return null;
}

/** One check in a window: what it asks, the numbers, and the way to them. */
function CheckWindow({ summary, check, start, onClose, onWrong }: { summary: GateSummary; check: CheckSummary; start: number; onClose: () => void; onWrong?: () => void }) {
  const kind = check.name.split(':')[0];
  const info = CHECKS[kind === 'latency_p95' ? 'latency' : kind];
  const rate = check.kind === 'rate' ? rateOf(summary, check) : undefined;
  const limit = check.threshold;
  const facts: Fact[] = [];
  if (rate) {
    facts.push({ name: t('Right answers'), value: t('{0} of {1}, {2}', rate.k, rate.n, formatPercent(rate.proportion)) });
    if (limit != null) {
      const over = rate.lower >= limit;
      facts.push({
        name: t('Sure part starts at'),
        value: formatPercent(rate.lower),
        end: (
          <span className="flex items-center gap-1.5 text-ink">
            {over ? <Check aria-hidden className="size-4 text-done" /> : <X aria-hidden className="size-4 text-fail-bar" />} {over ? t('over {0}', formatPercent(limit, 0)) : t('under {0}', formatPercent(limit, 0))}
          </span>
        ),
      });
      const needed = Array.from({ length: rate.n + 1 }, (_, right) => right).find((right) => Wilson.interval(right, rate.n).lower >= limit);
      if (!over) facts.push({ name: t('To pass now'), value: needed === undefined ? t('more questions: {0} are too few', rate.n) : t('{0} of {1} right answers', needed, rate.n) });
    }
  } else if (check.kind === 'latency' && summary.latency) {
    facts.push({ name: 'p50', value: formatSeconds(summary.latency.p50) }, { name: 'p95', value: formatSeconds(summary.latency.p95), end: checkRule(check) });
  } else {
    if (check.difference != null) facts.push({ name: t('Difference'), value: Change.points(Math.round(check.difference * 100)) });
    if (check.observed != null) facts.push({ name: t('At worst'), value: check.kind === 'paired' ? Change.points(Math.round(check.observed * 100)) : check.observed.toFixed(3), end: checkRule(check) });
  }
  if (check.n_needed) facts.push({ name: t('To decide'), value: t('about {0} questions', check.n_needed) });
  const wrong = rate ? rate.n - rate.k : 0;
  return (
    <Modal size="md" title={metricLabel(check.name)} note={info?.ask} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <CheckBar summary={summary} check={check} start={start} />
        <Facts facts={facts} />
        <details className="rounded-[10px] border border-line bg-canvas px-4 py-3 text-[13px]">
          <summary className="cursor-pointer text-ink">{t('How it is calculated')}</summary>
          <p className="mt-2 text-ink-soft">
            {check.kind === 'rate'
              ? t('Few answers can be right by luck. The Wilson interval shows between which rates the real one is, 95 times of 100. The check passes when the lower end is at least the limit.')
              : check.kind === 'latency'
                ? t('95 of 100 answers are faster than this time. The time that a model needs to get into memory does not count.')
                : t('Both versions answer the same questions. The check passes when the lower end of the difference is not under the limit.')}
          </p>
        </details>
        <WindowFoot
          left={
            <Button variant="ghost" onClick={onClose}>
              {t('Close')}
            </Button>
          }
        >
          {onWrong && wrong > 0 && (
            <Button
              variant="primary"
              onClick={() => {
                onClose();
                onWrong();
              }}
            >
              {wrong === 1 ? t('See the wrong question') : t('See the {0} wrong questions', wrong)}
            </Button>
          )}
        </WindowFoot>
      </div>
    </Modal>
  );
}
