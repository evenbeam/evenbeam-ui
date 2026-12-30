import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { cn } from '../lib/utils';

const QUESTIONS = 4;
const STEP_MS = 850;
/** The questions, the verdict, the door, and time to read. */
const VERDICT = QUESTIONS;
const DOOR = QUESTIONS + 1;
const STEPS = QUESTIONS + 5;
/** The first version passes, the second does not. */
const ACTS = [
  { version: 'v1', right: [true, true, true, true] },
  { version: 'v2', right: [true, false, true, false] },
];
const MOVE = 'transition-all duration-500 ease-out motion-reduce:transition-none';

/** Counts the steps of the picture. With reduced motion it stays on the end of the first act. */
function useSteps(): number {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      setStep(DOOR);
      return;
    }
    const timer = window.setInterval(() => setStep((now) => (now + 1) % (STEPS * ACTS.length)), STEP_MS);
    return () => window.clearInterval(timer);
  }, []);
  return step;
}

/** The questions go to the version, the answers get a mark, and the door opens or stays closed. */
export function GatePicture() {
  const step = useSteps();
  const act = ACTS[Math.floor(step / STEPS)];
  const at = step % STEPS;
  const passed = act.right.every(Boolean);
  const decided = at >= VERDICT;
  const open = passed && at >= DOOR;
  const line = !decided ? t('Your questions go to the agent.') : passed ? t('PASS: the version goes live.') : t('FAIL: users keep the old version.');
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <div aria-hidden className="flex h-[118px] items-center gap-3 overflow-hidden rounded-xl bg-well px-4">
        <div className="flex flex-col gap-1.5">
          {act.right.map((right, index) => (
            <div key={index} className="flex items-center gap-1.5">
              <span className={cn('rounded px-2 py-0.5 text-[11px] whitespace-nowrap', MOVE, index === at ? 'translate-x-1 bg-primary-500 font-semibold text-[#1e1b4b]' : 'bg-raised text-ink-soft')}>{t('Question {0}', index + 1)}</span>
              <span className={cn('grid size-4 place-items-center rounded-full text-[10px] font-bold', MOVE, index < at ? 'scale-100 opacity-100' : 'scale-0 opacity-0', right ? 'bg-pass-bg text-pass' : 'bg-fail-bg text-fail')}>{right ? '✓' : '✗'}</span>
            </div>
          ))}
        </div>
        <div className="relative h-full min-w-0 flex-1">
          {/* The way, the door on it, and the version that waits. */}
          <span className="absolute top-1/2 right-0 left-0 h-px bg-line-strong" />
          <span className={cn('absolute top-1/2 left-1/2 -mt-9 h-[72px] w-1.5 origin-top rounded', MOVE, open ? 'scale-y-[.12] bg-pass-bar' : decided && !passed ? 'bg-fail-bar' : 'bg-line-strong')} />
          <span className={cn('absolute top-1/2 z-10 -mt-3.5 rounded-lg border bg-pop px-2.5 py-1 font-mono text-xs font-semibold text-strong', MOVE, open ? 'left-[calc(100%-2.75rem)] border-pass-bar' : 'left-0 border-line-strong')}>{act.version}</span>
          <span className={cn('absolute top-2 left-1/2 rounded-full px-2 py-0.5 text-[11px] font-bold', MOVE, decided ? 'translate-x-3 opacity-100' : 'translate-x-0 opacity-0', passed ? 'bg-pass-bg text-pass' : 'bg-fail-bg text-fail')}>{passed ? 'PASS' : 'FAIL'}</span>
          <span className="absolute right-0 bottom-2.5 text-[11px] font-semibold text-ink-muted">{t('Live')}</span>
        </div>
      </div>
      <figcaption className="text-[13px] text-ink-soft">{line}</figcaption>
    </figure>
  );
}
