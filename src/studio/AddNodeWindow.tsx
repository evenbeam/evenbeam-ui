import { useMemo, useState } from 'react';
import type { NodeDescription } from '../api/types';
import { Button, Modal, SearchBox, Segmented, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { nodeSay } from './nodeArt';
import { NodePicture } from './NodePicture';
import { stageOf, STAGES, type StageKey } from './stages';

/** What fits after a node of the canvas, and the work that adds it. */
export interface Fit {
  key: string;
  label: string;
  spec: NodeDescription;
  /** A line to a node that is on the canvas already. */
  line?: boolean;
  onPick: () => void;
}

interface AddNodeWindowProps {
  specs: NodeDescription[];
  /** The part that opened the window; null: all parts. */
  stage: StageKey | null;
  /** The chosen node of the canvas, and what fits after it. */
  after?: string;
  fits: Fit[];
  /** The node type that the workflow needs next. */
  wanted?: string;
  onAdd: (type: string) => void;
  onClose: () => void;
}

interface Choice {
  key: string;
  title: string;
  say: string;
  type: string;
  pick: () => void;
}

/** The node types as cards with their pictures. What fits after the chosen node comes first. */
export function AddNodeWindow({ specs, stage, after, fits, wanted, onAdd, onClose }: AddNodeWindowProps) {
  const [query, setQuery] = useState('');
  const [part, setPart] = useState<StageKey | 'all'>(stage ?? 'all');
  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const shown = ({ title, type, description }: NodeDescription) => !needle || `${title} ${type} ${description} ${nodeSay(type)}`.toLowerCase().includes(needle);
    const inPart = (spec: NodeDescription) => part === 'all' || stageOf(spec) === part;
    const first = fits.filter((fit) => shown(fit.spec) && inPart(fit.spec)).map((fit): Choice => ({ key: fit.key, title: fit.line ? fit.label : fit.spec.title, say: fit.line ? t('A line to a node that is here already.') : nodeSay(fit.spec.type) || fit.spec.description, type: fit.spec.type, pick: fit.onPick }));
    const taken = new Set(fits.filter((fit) => !fit.line).map((fit) => fit.spec.type));
    const others = specs
      .filter((spec) => !taken.has(spec.type) && shown(spec) && inPart(spec))
      .sort((a, b) => Number(b.type === wanted) - Number(a.type === wanted) || STAGES.findIndex(({ key }) => key === stageOf(a)) - STAGES.findIndex(({ key }) => key === stageOf(b)))
      .map((spec): Choice => ({ key: spec.type, title: spec.title, say: nodeSay(spec.type) || spec.description, type: spec.type, pick: () => onAdd(spec.type) }));
    return [
      { name: after ? t('Fits after {0}', after) : t('Fits now'), choices: first },
      { name: first.length ? t('Others') : '', choices: others },
    ].filter((group) => group.choices.length > 0);
  }, [specs, fits, query, part, after, wanted, onAdd]);
  const all = groups.flatMap((group) => group.choices);
  const [chosen, setChosen] = useState<string | null>(wanted ?? null);
  const choice = all.find((item) => item.key === chosen) ?? all[0];
  const add = (item: Choice) => {
    item.pick();
    onClose();
  };
  return (
    <Modal wide title={t('Add a node')} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (choice) add(choice);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchBox label={t('Find a node')} value={query} onChange={setQuery} />
          <Segmented label={t('Stage')} value={part} onChange={setPart} options={[{ value: 'all', label: t('All') }, ...STAGES.map(({ key, name }) => ({ value: key, label: name }))]} />
        </div>
        <div className="flex max-h-[56vh] flex-col gap-4 overflow-y-auto p-0.5">
          {groups.map((group) => (
            <section key={group.name} aria-label={group.name || t('Add a node')} className="flex flex-col gap-2">
              {group.name && <h3 className="text-[13px] text-ink-muted">{group.name}</h3>}
              <div role="radiogroup" aria-label={group.name || t('Add a node')} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {group.choices.map((item) => (
                  <label key={item.key} onDoubleClick={() => add(item)} className={cn('eb-loop-host eb-art-play flex cursor-pointer flex-col gap-2.5 rounded-xl border bg-canvas/60 p-3.5', item === choice ? 'border-primary-500' : 'border-line-strong hover:border-ink-muted')}>
                    <span className="flex items-center gap-2 text-sm font-semibold text-strong">
                      <input type="radio" name="node" checked={item === choice} onChange={() => setChosen(item.key)} className="size-4 accent-primary-500" /> {item.title}
                    </span>
                    <NodePicture type={item.type} />
                    <span className="text-xs leading-[1.4] text-ink-soft">{item.say}</span>
                  </label>
                ))}
              </div>
            </section>
          ))}
          {all.length === 0 && <p className="py-6 text-center text-sm text-ink-muted">{t('No node matches.')}</p>}
        </div>
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" disabled={!choice}>
            {t('Add and connect')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
