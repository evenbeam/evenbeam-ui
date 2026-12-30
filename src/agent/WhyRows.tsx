import { t } from '../i18n';
import type { OwnQuestions } from './OwnQuestions';

/** "Why 30?": opens the reason for the number of questions. */
export function WhyRows({ questions }: { questions: OwnQuestions }) {
  return (
    <details className="w-full text-[13px]">
      <summary className="w-fit cursor-pointer text-link hover:underline">{questions.countsLines ? t('Why {0} lines?', questions.least) : t('Why {0} questions?', questions.least)}</summary>
      <p className="mt-1.5 max-w-[68ch] text-ink-soft">{questions.reason}</p>
    </details>
  );
}
