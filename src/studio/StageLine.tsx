import { Check, X } from 'lucide-react';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import type { StageView } from './StudioStages';
import type { StageKey } from './stages';

const DOT: Record<StageView['state'], string> = { done: '', failed: '', now: 'eb-stage bg-primary-500', held: 'bg-primary-500', open: 'bg-line-strong' };
const LINE: Record<StageView['state'], string> = { done: 'bg-done', failed: 'bg-fail-bar', now: 'bg-primary-500', held: 'bg-primary-500', open: '' };

/** Data, Answer, Check, Decide over the canvas: how far the workflow is. A click offers the nodes of that part. */
export function StageLine({ stages, onPick }: { stages: StageView[]; onPick?: (stage: StageKey) => void }) {
  return (
    <div role="group" aria-label={t('Stages')} className="grid grid-cols-2 border-b border-line bg-surface/70 md:grid-cols-4">
      {stages.map(({ key, name, text, state, share }) => (
        <button
          key={key}
          type="button"
          disabled={!onPick}
          onClick={() => onPick?.(key)}
          title={onPick && t('Add a node to {0}', name)}
          className="relative flex h-11 items-center gap-2.5 overflow-hidden border-r border-line pl-6 text-left last:border-r-0 enabled:hover:bg-raised/40"
        >
          {state === 'done' ? <Check aria-hidden className="size-3.5 text-done" /> : state === 'failed' ? <X aria-hidden className="size-3.5 text-fail-bar" /> : <span aria-hidden className={cn('size-[9px] shrink-0 rounded-full', DOT[state])} />}
          <span className={cn('text-[13px] font-semibold', state === 'open' ? 'text-ink-muted' : 'text-strong')}>{name}</span>
          <span className="truncate text-xs text-ink-muted">{text}</span>
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-track">
            <span className={cn('block h-[3px] transition-[width] duration-700', LINE[state])} style={{ width: `${Math.round(share * 100)}%` }} />
          </span>
        </button>
      ))}
    </div>
  );
}
