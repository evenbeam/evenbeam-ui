import { SpendButton } from '../spend/SpendButton';
import type { EstimateRequest } from '../api/types';
import { RotateCw } from 'lucide-react';
import type { JudgeOpinion, JudgeSample } from '../api/types';
import { Button, ErrorState, Progress, StateChip } from '../components/ui';
import { t } from '../i18n';
import { Agreement } from './Agreement';
import { AnswerText } from './AnswerText';

interface CompareJudgeProps {
  project: string;
  /** What the answers that the judge did not read yet will use. */
  work: () => EstimateRequest;
  judge: string;
  total: number;
  agreement: Agreement;
  opinions: Record<string, JudgeOpinion>;
  reads: boolean;
  error: Error | null;
  onRead: () => void;
  /** The person looks again and takes their own mark back. */
  onChangeMark: (sample: JudgeSample) => void;
}

/** What the judge said about the answers that the person marked. */
export function CompareJudge({ project, work, judge, total, agreement, opinions, reads, error, onRead, onChangeMark }: CompareJudgeProps) {
  if (agreement.total < total)
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="text-sm text-ink-soft">
          {t('{0} read {1} of {2} answers.', judge, agreement.total, total)}
        </p>
        <Progress value={agreement.total / total} label={t('Answers that the judge read')} />
        {error && <ErrorState error={error} />}
        {!reads && (
          <SpendButton project={project} work={work} title={t('Compare')} variant="primary" className="self-start" onSpend={onRead}>
            <RotateCw aria-hidden className="size-4" /> {agreement.total ? t('Go on') : t('Start it')}
          </SpendButton>
        )}
      </div>
    );
  const { kappa } = agreement;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <StateChip tone={agreement.enough ? 'good' : 'bad'}>{agreement.enough ? t('AGREES') : t('DISAGREES')}</StateChip>
        <span className="text-sm text-ink-soft">
          {agreement.enough ? t('This judge can decide in the gate.') : t('Make the question clearer or choose another judge. Your marks stay.')}
        </span>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Count title={t('The same as you')} value={`${agreement.same} / ${agreement.total}`} note={t('needs {0}', Math.ceil(Agreement.SHARE * agreement.total))} />
        <Count title={t('Above luck (kappa)')} value={kappa === null ? '–' : kappa.toFixed(2)} note={kappa === null ? t('not measured') : t('needs {0}', Agreement.KAPPA.toFixed(2))} />
        <Count title={t('Bad answers it let through')} value={`${agreement.missed} / ${agreement.bad}`} />
        <Count title={t('Good answers it refused')} value={`${agreement.strict} / ${agreement.good}`} />
      </ul>
      {kappa === null && (
        <p role="alert" className="rounded-xl bg-amber-soft px-4 py-3 text-sm text-link">
          {agreement.bad ? t('You marked every answer as bad, so nobody knows if the judge sees a good one.') : t('You marked every answer as good, so nobody knows if the judge catches a bad one.')}
        </p>
      )}
      {agreement.differ.length > 0 && (
        <section aria-label={t('Where you differ')} className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-strong">{t('Where you differ')}</h3>
          {agreement.differ.map((sample) => (
            <details key={sample.item_id} className="rounded-xl border border-line">
              <summary className="flex cursor-pointer flex-wrap items-center gap-2.5 px-4 py-3 text-[13px]">
                <span className="min-w-0 flex-1 truncate">{Object.values(sample.fields).map(String).join(' · ')}</span>
                <span className="text-xs text-ink-muted">{opinions[sample.item_id].good ? t('you: bad · judge: good') : t('you: good · judge: bad')}</span>
              </summary>
              <div className="flex flex-col gap-3 border-t border-line p-4">
                <AnswerText sample={sample} />
                <p className="text-[13px] text-ink-soft [overflow-wrap:anywhere]">{t('The judge wrote: {0}', opinions[sample.item_id].text)}</p>
                <Button size="sm" className="self-start" onClick={() => onChangeMark(sample)}>
                  {t('The judge is right, change my mark')}
                </Button>
              </div>
            </details>
          ))}
        </section>
      )}
    </div>
  );
}

function Count({ title, value, note }: { title: string; value: string; note?: string }) {
  return (
    <li className="flex flex-col gap-1 rounded-xl bg-well p-4">
      <span className="text-xs text-ink-muted">{title}</span>
      <span className="text-xl font-semibold text-strong tabular-nums">{value}</span>
      {note && <span className="text-xs text-ink-muted">{note}</span>}
    </li>
  );
}
