import { useState, type ReactNode } from 'react';
import type { GateSummary } from '../api/types';
import { metricLabel } from '../components/release';
import { Table, Td, Th, VerdictBadge } from '../components/ui';
import { AccuracyScale } from '../fleet/Accuracy';
import { CheckBar, CheckFigure } from '../gates/ChecksTable';
import { checkRule, rateOf } from '../components/release';
import { t } from '../i18n';
import { QuestionDots, QuestionWindow } from './AnswersPane';
import { PanelSplit } from './StudioPanel';
import type { AskedQuestion, RunAnswers } from './RunAnswers';

/** What the gate decided: every answer as a dot, and the checks behind the verdict (canvas: Studio, result). */
export function ResultPane({ summary, answers, reason, stale, children }: { summary: GateSummary; answers: RunAnswers; /** Why it did not pass. */ reason: string; stale: boolean; children?: ReactNode }) {
  const [open, setOpen] = useState<AskedQuestion | null>(null);
  const start = AccuracyScale.start(summary.checks.map((check) => ({ label: '', check, rate: rateOf(summary, check)! })).filter((item) => item.rate && item.check.kind === 'rate'));
  const { right } = answers;
  return (
    <>
      <PanelSplit
        left={
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-semibold text-strong">{right === undefined ? t('{0} answers', answers.list.length) : t('{0} of {1} right', right, answers.list.length)}</h3>
              <span className="flex flex-wrap gap-2">{children}</span>
            </div>
            {reason && <p className="text-[13px] text-ink-soft">{reason}</p>}
            {stale && <p className="text-[13px] text-run">{t('From before your last change.')}</p>}
            <QuestionDots answers={answers} working={false} onPick={setOpen} />
          </>
        }
      >
        <Table aria-label={t('Checks')}>
          <thead>
            <tr>
              <Th>{t('Check')}</Th>
              <Th className="w-1/2">{t('Result, interval and limit')}</Th>
              <Th>{t('Verdict')}</Th>
            </tr>
          </thead>
          <tbody>
            {summary.checks.map((check) => (
              <tr key={check.name}>
                <Td>
                  <span className="text-ink">{metricLabel(check.name)}</span>
                  <span className="block text-xs text-ink-muted">{checkRule(check)}</span>
                </Td>
                <Td>
                  <span className="flex items-center gap-4">
                    <span className="w-20 shrink-0">
                      <CheckFigure summary={summary} check={check} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <CheckBar summary={summary} check={check} start={start} />
                    </span>
                  </span>
                </Td>
                <Td>
                  <VerdictBadge verdict={check.verdict} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </PanelSplit>
      {open && <QuestionWindow item={open} onClose={() => setOpen(null)} />}
    </>
  );
}
