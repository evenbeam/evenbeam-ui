import type { JudgeSample } from '../api/types';
import { t } from '../i18n';

/** One answer of the last gate, with its question and the expected answer. */
export function AnswerText({ sample }: { sample: JudgeSample }) {
  return (
    <dl className="flex flex-col gap-3 rounded-xl bg-well p-4 text-sm [overflow-wrap:anywhere]">
      <div>
        <dt className="text-xs text-ink-muted">{t('Question')}</dt>
        <dd className="mt-0.5 max-h-48 overflow-y-auto whitespace-pre-wrap text-ink-soft">{Object.values(sample.fields).map(String).join('\n')}</dd>
      </div>
      <div>
        <dt className="text-xs text-ink-muted">{t('Answer')}</dt>
        <dd className="mt-0.5 max-h-64 overflow-y-auto font-medium whitespace-pre-wrap text-strong">{sample.answer}</dd>
      </div>
      {sample.expected && (
        <div>
          <dt className="text-xs text-ink-muted">{t('Expected answer')}</dt>
          <dd className="mt-0.5 whitespace-pre-wrap text-ink-soft">{sample.expected}</dd>
        </div>
      )}
    </dl>
  );
}
