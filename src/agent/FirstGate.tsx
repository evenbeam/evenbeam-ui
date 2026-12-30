import { Card } from '../components/ui';
import { t } from '../i18n';
import type { OwnQuestions } from './OwnQuestions';
import { WhyRows } from './WhyRows';

/** What a gate is for. It is on the page of an agent until its first gate. */
export function FirstGate({ questions }: { questions: OwnQuestions }) {
  return (
    <Card aria-label={t('What is a gate?')} className="flex flex-col gap-1.5 px-5 py-4 text-sm">
      <h2 className="font-semibold text-strong">{t('What is a gate?')}</h2>
      <p className="max-w-[68ch] text-ink-soft">{t('The last test before users see a version. It asks the agent your questions, compares the answers with the answers that you expect, and says PASS or FAIL. Only a version with PASS goes live.')}</p>
      <WhyRows questions={questions} />
    </Card>
  );
}
