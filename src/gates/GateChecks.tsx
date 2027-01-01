import { useState } from 'react';
import type { CheckSummary, GateSummary } from '../api/types';
import { checkRule, metricLabel, rateOf } from '../components/release';
import { IntervalTrack, Modal, VerdictBadge } from '../components/ui';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { t } from '../i18n';
import { formatInterval } from '../lib/format';
import { cn } from '../lib/utils';
import { CHECKS } from './checks';
import { CheckFigure } from './CheckFigure';

const TONE: Record<string, 'pass' | 'fail'> = { PASS: 'pass', FAIL: 'fail' };

/** The checks of a gate as tiles: a number, its track and the limit. A click tells the rest. */
export function GateChecks({ summary }: { summary: GateSummary }) {
  const [open, setOpen] = useState<CheckSummary | null>(null);
  // What blocks the version comes first.
  const checks = [...summary.checks].sort((a, b) => Number(a.verdict === 'PASS') - Number(b.verdict === 'PASS'));
  return (
    <>
      <ul aria-label={t('Checks')} className="eb-art-play grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {checks.map((check, index) => (
          <li key={check.name} className="eb-enter" style={{ animationDelay: `${index * 70}ms` }}>
            <button
              type="button"
              onClick={() => setOpen(check)}
              className={cn('flex h-full w-full cursor-pointer flex-col gap-3 rounded-2xl border bg-surface p-4 text-left transition-colors hover:border-primary-500', check.verdict === 'FAIL' ? 'border-fail-bar' : 'border-line')}
            >
              <span className="flex w-full items-start justify-between gap-2">
                <span className="text-[13px] font-semibold text-ink-soft">{metricLabel(check.name)}</span>
                <VerdictBadge verdict={check.verdict} />
              </span>
              <Figure summary={summary} check={check} />
            </button>
          </li>
        ))}
      </ul>
      {open && <CheckWindow summary={summary} check={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Figure({ summary, check }: { summary: GateSummary; check: CheckSummary }) {
  const figure = CheckFigure.of(summary, check);
  return (
    <span className="mt-auto flex w-full flex-col gap-3">
      <span className="text-[28px] leading-none font-semibold text-strong">{figure.value === null ? '–' : <AnimatedNumber value={figure.value} decimals={figure.decimals} suffix={figure.suffix} />}</span>
      {figure.track && <IntervalTrack {...figure.track} tone={TONE[check.verdict] ?? 'nd'} label={checkRule(check)} />}
    </span>
  );
}

function CheckWindow({ summary, check, onClose }: { summary: GateSummary; check: CheckSummary; onClose: () => void }) {
  const kind = check.name.split(':')[0];
  const info = CHECKS[kind === 'latency_p95' ? 'latency' : kind];
  const rate = check.kind === 'rate' ? rateOf(summary, check) : undefined;
  const facts: [string, string][] = [[t('Limit'), checkRule(check) || '–']];
  if (rate) facts.push([t('Right answers'), t('{0} of {1}', rate.k, rate.n)], [t('95% interval'), formatInterval(rate.lower, rate.upper)]);
  else if (check.kind !== 'latency') facts.push([t('Lower bound'), check.observed === null || check.observed === undefined ? '–' : check.observed.toFixed(3)]);
  if (check.n_needed) facts.push([t('To decide'), t('about {0} questions', check.n_needed)]);
  return (
    <Modal title={metricLabel(check.name)} onClose={onClose}>
      <div className="eb-art-play flex flex-col gap-5">
        {info && <p className="text-sm text-ink-soft">{info.ask}</p>}
        <div className="flex items-start justify-between gap-4">
          <Figure summary={summary} check={check} />
          <VerdictBadge verdict={check.verdict} />
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[13px]">
          {facts.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-ink-muted">{name}</dt>
              <dd className="text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
