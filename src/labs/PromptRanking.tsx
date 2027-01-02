import { t } from '../i18n';
import { Wilson } from '../help/Wilson';
import { formatPercent } from '../lib/format';
import { cn } from '../lib/utils';
import type { PromptAnswer } from './types';

/** A prompt with its score on the questions of a run. */
export interface Scored {
  key: string;
  label: string;
  /** The mean score of the judge, 0 to 1. */
  rate: number;
  p95: number;
  answers: PromptAnswer[];
}

/** The prompts from the best to the worst, and if the difference can be luck. */
export function PromptRanking({ scored, questions }: { scored: Scored[]; questions: number }) {
  const order = [...scored].sort((a, b) => b.rate - a.rate);
  const [best, second] = order;
  const n = best.answers.length || questions;
  const close = second !== undefined && Wilson.interval(Math.round(second.rate * n), n).upper >= Wilson.interval(Math.round(best.rate * n), n).lower;
  return (
    <>
      <ol>
        {order.map((prompt) => (
          <li key={prompt.key} className="flex items-center gap-3 border-t border-line px-[18px] py-3 text-[13px]">
            <span className="w-52 shrink-0 truncate text-ink" title={prompt.label}>
              {prompt.label}
            </span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-[5px] bg-track">
              <span className={cn('eb-art-grow block h-2.5 rounded-[5px]', prompt.rate >= 0.7 ? 'bg-pass-bar' : 'bg-fail-bar')} style={{ width: `${prompt.rate * 100}%` }} />
            </span>
            <span className="w-11 text-right font-semibold text-strong tabular-nums">{formatPercent(prompt.rate, 0)}</span>
          </li>
        ))}
      </ol>
      {second && (
        <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">
          {close ? t('The first two are close. With {0} questions the difference can be luck.', n) : t('{0} is better, also when luck counts.', best.label)}
        </p>
      )}
    </>
  );
}
