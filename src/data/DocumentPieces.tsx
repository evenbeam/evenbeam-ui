import { Search, SlidersHorizontal } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, ErrorState, Modal, TextField, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { usePieces } from './api';

/** Shown under the pieces that the agent reads, so that a near miss is visible. */
const MORE = 2;
const USUAL = { size: 300, overlap: 30, count: 2 };

/** What the search of an agent finds in the document for one question (canvas: Document). */
export function DocumentPieces({ id, number }: { id: number; number: number }) {
  const pieces = usePieces(id, number);
  const [question, setQuestion] = useState('');
  const [cut, setCut] = useState(USUAL);
  const [settings, setSettings] = useState(false);
  const ask = (now = cut) => pieces.mutate({ question: question.trim(), chunk_size: now.size, chunk_overlap: now.overlap, top_k: Math.min(20, now.count + MORE) });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (question.trim()) ask();
  };
  const found = pieces.data;
  return (
    <div className="-mx-[18px] -mb-[18px]">
      <form onSubmit={submit} className="flex flex-wrap items-center gap-3 px-[18px] pb-3.5">
        <label className="relative block w-full sm:w-[420px]">
          <span className="sr-only">{t('Ask the document')}</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
          <input
            aria-label={t('Ask the document')}
            placeholder={t('Ask the document')}
            maxLength={2000}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            className="h-10 w-full rounded-lg border border-line-strong bg-canvas pr-3 pl-9 text-sm text-ink placeholder:text-ink-muted focus:border-primary-400 focus:outline-none"
          />
        </label>
        <Button type="submit" busy={pieces.isPending} disabled={!question.trim()}>
          {t('Ask')}
        </Button>
        <button type="button" onClick={() => setSettings(true)} className="ml-auto flex min-h-9 cursor-pointer items-center gap-2 text-[13px] text-ink-muted hover:text-ink">
          {cut.count === 1 ? t('The agent reads the first one') : t('The agent reads the first {0}', cut.count)} <SlidersHorizontal aria-hidden className="size-4" />
        </button>
      </form>
      {pieces.error && (
        <div className="px-[18px] pb-4">
          <ErrorState error={pieces.error} />
        </div>
      )}
      {!found && !pieces.error && <p className="border-t border-line px-[18px] py-5 text-[13px] text-ink-muted">{t('An agent does not read the whole document. It gets the pieces that fit the question best. Ask one to see them.')}</p>}
      {found && (
        <ol aria-label={t('Pieces')}>
          {found.pieces.map((piece, index) => {
            const read = index < cut.count;
            const score = found.scores?.[index];
            return (
              <li key={index} className={cn('eb-enter flex items-center gap-3 border-t border-line px-[18px] py-3 text-[13px] leading-relaxed', read ? 'text-strong' : 'text-ink-muted')}>
                <span className="text-xs text-ink-muted">{index + 1}</span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere] whitespace-pre-wrap">{piece}</span>
                {score !== undefined && (
                  <span className="flex items-center gap-3" title={t('How near the piece is to the question, from 0 to 1')}>
                    <span aria-hidden className="h-1 w-24 overflow-hidden rounded bg-track">
                      <span className={cn('eb-art-grow block h-1 rounded', read ? 'bg-pass-bar' : 'bg-nd-bg')} style={{ width: `${score * 100}%` }} />
                    </span>
                    <span className="font-mono text-ink">{score.toFixed(2)}</span>
                  </span>
                )}
              </li>
            );
          })}
          {found.pieces.length === 0 && <li className="border-t border-line px-[18px] py-4 text-[13px] text-ink-muted">{t('The search finds nothing for this question.')}</li>}
        </ol>
      )}
      {settings && (
        <CutWindow
          cut={cut}
          onClose={() => setSettings(false)}
          onSave={(next) => {
            setCut(next);
            setSettings(false);
            if (question.trim()) ask(next);
          }}
        />
      )}
    </div>
  );
}

/** How the text is cut: the same numbers as in the search step of an agent. */
function CutWindow({ cut, onClose, onSave }: { cut: typeof USUAL; onClose: () => void; onSave: (cut: typeof USUAL) => void }) {
  const [size, setSize] = useState(String(cut.size));
  const [overlap, setOverlap] = useState(String(cut.overlap));
  const [count, setCount] = useState(String(cut.count));
  const fits = Number(overlap) < Number(size);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (fits) onSave({ size: Number(size), overlap: Number(overlap), count: Number(count) });
  };
  return (
    <Modal title={t('How the text is cut')} note={t('The same numbers as in the search step of an agent. Nothing is saved.')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label={t('Characters in a piece')} type="number" min={50} max={4000} value={size} onChange={(event) => setSize(event.target.value)} />
        <TextField label={t('Shared with the next piece')} type="number" min={0} max={1000} value={overlap} onChange={(event) => setOverlap(event.target.value)} error={fits ? undefined : t('It must be less than the piece.')} />
        <TextField label={t('How many pieces the agent reads')} type="number" min={1} max={18} value={count} onChange={(event) => setCount(event.target.value)} />
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" disabled={!fits}>
            {t('Use these')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
