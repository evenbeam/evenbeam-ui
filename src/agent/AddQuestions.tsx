import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useImports } from '../api/queries';
import type { Agent } from '../api/types';
import { Button, Modal, Progress, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import type { OwnQuestions } from './OwnQuestions';

type Way = 'production' | 'file' | 'hand' | 'other';

interface AddQuestionsProps {
  agent: Agent;
  questions: OwnQuestions;
  /** The dataset of the agent; null: it has none yet. */
  asset: number | null;
  /** Opens the list of the datasets. */
  onOther: () => void;
  onClose: () => void;
}

/** Where the new questions come from; how many are missing stays in sight (canvas: Add questions). */
export function AddQuestions({ agent, questions, asset, onOther, onClose }: AddQuestionsProps) {
  const navigate = useNavigate();
  const imports = useImports().data ?? [];
  const waiting = imports.find((item) => item.counts.pending > 0);
  const [way, setWay] = useState<Way>(waiting ? 'production' : asset === null ? 'file' : 'hand');
  const ref = `${agent.project}/${agent.slug}`;
  const ways: { value: Way; name: string; what: string; note?: string }[] = [
    { value: 'production', name: t('From production'), what: waiting ? t('{0} records wait in {1}', waiting.counts.pending, waiting.filename) : t('real questions of your users, from a log'), note: t('most real') },
    { value: 'file', name: t('From a file'), what: asset === null ? t('a new dataset from CSV or JSONL') : t('CSV or JSONL with the same fields') },
    ...(asset === null ? [] : [{ value: 'hand' as const, name: t('By hand'), what: t('one row after another') }]),
    { value: 'other', name: t('From another dataset'), what: t('search all datasets of this project') },
  ];
  const next = () => {
    if (way === 'other') return onOther();
    if (way === 'production') return navigate(waiting ? `/imports/${waiting.id}/review` : '/imports/new');
    if (way === 'hand') return navigate(`/datasets/${asset}?add=1`);
    return navigate(asset === null ? `/datasets/new?for=${ref}` : `/datasets/${asset}/new`);
  };
  const missing = Math.max(0, questions.least - questions.rows);
  return (
    <Modal size="md" title={questions.dataset ? t('Add questions to {0}', questions.dataset.split('@')[0]) : t('Add questions')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="flex items-center justify-between gap-3 text-sm">
            <b className="text-strong">{t('{0} of {1}', questions.rows, questions.least)}</b>
            <span className="text-[13px] text-ink-muted">{missing ? t('{0} more, then the gate can decide', missing) : t('enough, more make it surer')}</span>
          </span>
          <Progress value={questions.least ? questions.rows / questions.least : 1} tone={missing ? 'amber' : 'pass'} label={t('Questions')} />
        </div>
        <div role="radiogroup" aria-label={t('Where from?')} className="flex flex-col gap-2.5">
          {ways.map((item) => (
            <label key={item.value} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3', way === item.value ? 'border-primary-500' : 'border-line-strong')}>
              <input type="radio" name="way" checked={way === item.value} onChange={() => setWay(item.value)} className="accent-primary-500" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-semibold text-strong">{item.name}</span>
                <span className="truncate text-xs text-ink-muted">{item.what}</span>
              </span>
              {item.note && <span className="text-xs text-ink-muted">{item.note}</span>}
            </label>
          ))}
        </div>
        <WindowFoot onCancel={onClose}>
          <Button variant="primary" onClick={next}>
            {t('Next')}
          </Button>
        </WindowFoot>
      </div>
    </Modal>
  );
}
