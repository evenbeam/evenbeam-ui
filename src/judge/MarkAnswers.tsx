import { Check, Undo2, X } from 'lucide-react';
import { useEffect } from 'react';
import type { JudgeSample } from '../api/types';
import { Button, Progress } from '../components/ui';
import { t } from '../i18n';
import { AnswerText } from './AnswerText';

interface MarkAnswersProps {
  samples: JudgeSample[];
  marks: Record<string, boolean>;
  onMarks: (marks: Record<string, boolean>) => void;
}

/** The person says good or bad, one answer at a time. The opinion of the judge stays away: it could change theirs. */
export function MarkAnswers({ samples, marks, onMarks }: MarkAnswersProps) {
  const done = samples.filter((sample) => sample.item_id in marks);
  const next = samples.find((sample) => !(sample.item_id in marks));
  const back = () => onMarks(Object.fromEntries(Object.entries(marks).filter(([item]) => item !== done[done.length - 1].item_id)));
  const say = (good: boolean) => onMarks({ ...marks, [next!.item_id]: good });
  // The keys make 20 answers quick: B is bad, G is good, U takes the last one back.
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).closest('input, textarea, select, [role=dialog]')) return;
      const key = event.key.toLowerCase();
      if (next && key === 'b') say(false);
      else if (next && key === 'g') say(true);
      else if (done.length && key === 'u') back();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  });
  return (
    <>
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <Progress value={done.length / samples.length} label={t('Marked answers')} />
        </div>
        <span role="status" className="text-[13px] text-ink-muted">
          {t('{0} of {1}', done.length, samples.length)}
        </span>
        <Button size="sm" variant="ghost" disabled={!done.length} onClick={back}>
          <Undo2 aria-hidden className="size-4" /> {t('Undo the last one')}
        </Button>
      </div>
      {next ? (
        <div key={next.item_id} className="eb-enter flex flex-col gap-4">
          <AnswerText sample={next} />
          <div className="flex flex-wrap items-center gap-2.5">
            <Button onClick={() => say(false)}>
              <X aria-hidden className="size-4 text-fail" /> {t('Bad answer')}
            </Button>
            <Button onClick={() => say(true)}>
              <Check aria-hidden className="size-4 text-pass" /> {t('Good answer')}
            </Button>
            <span className="ml-auto text-xs text-ink-muted">{t('Keys: B and G, back with U')}</span>
          </div>
        </div>
      ) : (
        <p className="text-sm text-ink-soft">{t('You marked every answer. The judge reads them now, without your marks.')}</p>
      )}
    </>
  );
}
