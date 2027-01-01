import { useState } from 'react';
import type { FlowStep } from '../api/types';
import { Button, Modal, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { NodePicture } from '../studio/NodePicture';
import { STEP_ART } from './stepArt';

const KINDS: { kind: FlowStep['kind']; title: string; say: string }[] = [
  { kind: 'model', title: t('Model'), say: t('Writes an answer or a text for the next step.') },
  { kind: 'search', title: t('Search'), say: t('Finds the pieces of your documents that fit the question.') },
];

/** What kind of step comes between two others (canvas: Add a step). */
export function AddStepWindow({ after, onAdd, onClose }: { /** The step before it. */ after: string; onAdd: (kind: FlowStep['kind']) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<FlowStep['kind']>('model');
  const add = (kind: FlowStep['kind']) => {
    onAdd(kind);
    onClose();
  };
  return (
    <Modal size="md" title={t('Add a step after {0}', after)} note={t('The next step gets what it gives.')} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          add(chosen);
        }}
      >
        <div role="radiogroup" aria-label={t('Kind')} className="grid gap-3 sm:grid-cols-2">
          {KINDS.map(({ kind, title, say }) => (
            <label key={kind} onDoubleClick={() => add(kind)} className={cn('eb-loop-host eb-art-play flex cursor-pointer flex-col gap-2.5 rounded-xl border bg-canvas/60 p-3.5', chosen === kind ? 'border-primary-500' : 'border-line-strong hover:border-ink-muted')}>
              <span className="flex items-center gap-2 text-sm font-semibold text-strong">
                <input type="radio" name="kind" checked={chosen === kind} onChange={() => setChosen(kind)} className="size-4 accent-primary-500" /> {title}
              </span>
              <NodePicture type={STEP_ART[kind]} />
              <span className="text-xs leading-[1.4] text-ink-soft">{say}</span>
            </label>
          ))}
        </div>
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary">
            {t('Add the step')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
