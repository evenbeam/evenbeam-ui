import { X } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { useMe } from '../auth/session';
import { Button, Card } from '../components/ui';
import { t } from '../i18n';
import { GateIntro } from './GateIntro';
import { GatePicture } from './GatePicture';
import type { OwnQuestions } from './OwnQuestions';
import { WhyRows } from './WhyRows';

function useGateIntro() {
  const username = useMe().data?.username ?? '';
  const closed = useSyncExternalStore(GateIntro.subscribe, () => GateIntro.isClosed(username));
  return { closed, set: (value: boolean) => GateIntro.set(username, value) };
}

/** What a gate is for. It is on the page of an agent until its first gate, or until the user closes it. */
export function FirstGate({ questions }: { questions: OwnQuestions }) {
  const { closed, set } = useGateIntro();
  if (closed) return null;
  return (
    <Card role="region" aria-label={t('What is a gate?')} className="relative grid items-center gap-x-8 gap-y-3 py-4 pr-12 pl-5 text-sm lg:grid-cols-[1fr_minmax(0,460px)]">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-semibold text-strong">{t('What is a gate?')}</h2>
        <p className="max-w-[68ch] text-ink-soft">{t('The last test before users see a version. It asks the agent your questions, compares the answers with the answers that you expect, and says PASS or FAIL. Only a version with PASS goes live.')}</p>
        <WhyRows questions={questions} />
      </div>
      <GatePicture />
      <Button size="sm" variant="ghost" aria-label={t('Close')} title={t('Close')} onClick={() => set(true)} className="absolute top-2 right-2 px-2">
        <X aria-hidden className="size-4" />
      </Button>
    </Card>
  );
}

/** Brings the closed explanation back. */
export function ShowGateIntro() {
  const { closed, set } = useGateIntro();
  if (!closed) return null;
  return (
    <button type="button" onClick={() => set(false)} className="w-fit text-[13px] text-link hover:underline">
      {t('What is a gate?')}
    </button>
  );
}
