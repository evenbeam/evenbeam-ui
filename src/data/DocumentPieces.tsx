import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, ErrorState, TextField } from '../components/ui';
import { t } from '../i18n';
import { usePieces } from './api';

/** What the search of an agent finds in the document for one question. */
export function DocumentPieces({ id, number }: { id: number; number: number }) {
  const pieces = usePieces(id, number);
  const [question, setQuestion] = useState('');
  const [size, setSize] = useState('300');
  const [overlap, setOverlap] = useState('30');
  const [count, setCount] = useState('3');
  const fits = Number(overlap) < Number(size);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    pieces.mutate({ question: question.trim(), chunk_size: Number(size), chunk_overlap: Number(overlap), top_k: Number(count) });
  };
  return (
    <>
      <p className="text-sm text-ink-muted">{t('An agent does not read the whole document. It gets the pieces that fit the question best. Ask one to see them.')}</p>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label={t('Question')} required maxLength={2000} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={t('Can I return it without an invoice?')} />
        <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <TextField label={t('Characters in a piece')} type="number" min={50} max={4000} value={size} onChange={(event) => setSize(event.target.value)} />
          <TextField label={t('Shared with the next piece')} type="number" min={0} max={1000} value={overlap} onChange={(event) => setOverlap(event.target.value)} error={fits ? undefined : t('It must be less than the piece.')} />
          <TextField label={t('How many pieces')} type="number" min={1} max={20} value={count} onChange={(event) => setCount(event.target.value)} />
          <Button type="submit" variant="primary" busy={pieces.isPending} disabled={!question.trim() || !fits}>
            <Search aria-hidden className="size-4" /> {t('Find pieces')}
          </Button>
        </div>
      </form>
      {pieces.error && <ErrorState error={pieces.error} />}
      {pieces.data && (
        <ol aria-label={t('Pieces')} className="flex flex-col gap-3">
          {pieces.data.pieces.map((piece, index) => (
            <li key={index} className="eb-enter flex gap-3 rounded-xl bg-well p-4 text-sm leading-relaxed">
              <span className="font-mono text-xs text-ink-muted">{index + 1}</span>
              <span className="[overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{piece}</span>
            </li>
          ))}
          {pieces.data.pieces.length === 0 && <li className="text-sm text-ink-muted">{t('The search finds nothing for this question.')}</li>}
        </ol>
      )}
    </>
  );
}
