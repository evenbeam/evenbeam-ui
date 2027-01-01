import { Check, MessageSquareReply, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useChangeNote, useRemoveNote, useSeenNote, useSolveNote } from '../api/queries';
import type { NoteRecord } from '../api/types';
import { Button, StateChip, useToast } from '../components/ui';
import { t } from '../i18n';
import { formatAgo, formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { Avatar } from './Avatar';
import { CommentBox } from './CommentBox';
import { NeedsAnswer, NewComment } from './NewComment';
import { Talks, type TalkGroup } from './Talks';

const ACTION = 'min-h-7 px-2 text-xs';

interface TalkProps {
  talk: TalkGroup;
  /** May the reader answer and solve? */
  canWrite: boolean;
  /** A note of this talk names the reader, who has not answered yet. */
  namesMe: boolean;
  /** What the talk is about; only a list of several things needs it. */
  about?: ReactNode;
}

/** A comment with its answers below it, and a box for the next answer. */
export function Talk({ talk, canWrite, namesMe, about }: TalkProps) {
  const [answering, setAnswering] = useState(false);
  const seen = useSeenNote();
  const toast = useToast();
  const { first, answers } = talk;
  return (
    <li className={cn('flex flex-col gap-3 rounded-xl p-2.5', Talks.isOpen(talk) && 'bg-run-bg/40')}>
      {(about || namesMe) && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          {about}
          {namesMe && <StateChip tone="wait">{t('NAMES YOU')}</StateChip>}
          {namesMe && (
            <Button size="sm" variant="ghost" className={ACTION} busy={seen.isPending} onClick={() => seen.mutate(first.id, { onError: (error) => toast(error.message, 'error') })}>
              <Check aria-hidden className="size-3.5" /> {t('I have seen it')}
            </Button>
          )}
        </div>
      )}
      <Note note={first} canSolve={canWrite} />
      {(answers.length > 0 || canWrite) && (
        <div className="ml-4 flex flex-col gap-3 border-l-2 border-line-strong pl-7">
          {answers.length > 0 && (
            <ul aria-label={t('Answers')} className="flex flex-col gap-3">
              {answers.map((note) => (
                <li key={note.id}>
                  <Note note={note} canSolve={canWrite} small />
                </li>
              ))}
            </ul>
          )}
          {canWrite &&
            (answering ? (
              <NewComment project={first.project} kind={first.target_kind} target={first.target} answers={first.id} onDone={() => setAnswering(false)} onCancel={() => setAnswering(false)} />
            ) : (
              <Button size="sm" variant="ghost" className={cn(ACTION, '-ml-2 self-start')} onClick={() => setAnswering(true)}>
                <MessageSquareReply aria-hidden className="size-3.5" /> {t('Answer')}
              </Button>
            ))}
        </div>
      )}
    </li>
  );
}

function Note({ note, canSolve, small = false }: { note: NoteRecord; canSolve: boolean; small?: boolean }) {
  const [mode, setMode] = useState<'read' | 'edit' | 'delete'>('read');
  const open = note.needs_answer && !note.solved_at;
  const author = note.author ?? t('a removed user');
  return (
    <article aria-label={t('Comment of {0}', author)} className="flex gap-3 text-sm">
      <Avatar name={author} small={small} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
          <b className="text-[13px] font-semibold text-strong">{author}</b>
          <time dateTime={note.created_at} title={formatDate(note.created_at)}>
            {formatAgo(note.created_at)}
          </time>
          {note.edited_at && <span title={formatDate(note.edited_at)}>{t('edited')}</span>}
          {open && <StateChip tone="wait">{t('NEEDS AN ANSWER')}</StateChip>}
          {note.needs_answer && note.solved_at && <StateChip tone="good">{t('SOLVED')}</StateChip>}
          {note.solved_at && note.solved_by && <span>{note.solved_by}</span>}
        </div>
        {mode === 'edit' ? (
          <EditNote note={note} onDone={() => setMode('read')} />
        ) : (
          <>
            <p className="break-words whitespace-pre-wrap text-ink"><Body note={note} /></p>
            {mode === 'delete' ? <DeleteNote note={note} onCancel={() => setMode('read')} /> : <NoteActions note={note} canSolve={canSolve} open={open} onMode={setMode} />}
          </>
        )}
      </div>
    </article>
  );
}

function Body({ note }: { note: NoteRecord }) {
  return Talks.parts(note.body, note.mentions).map((part, at) =>
    part.person ? (
      <b key={at} className="font-semibold text-primary-500">
        {part.text}
      </b>
    ) : (
      part.text
    ),
  );
}

function NoteActions({ note, canSolve, open, onMode }: { note: NoteRecord; canSolve: boolean; open: boolean; onMode: (mode: 'edit' | 'delete') => void }) {
  const solve = useSolveNote();
  const toast = useToast();
  const canClose = note.needs_answer && canSolve;
  if (!canClose && !note.can_edit && !note.can_delete) return null;
  return (
    <div className="-ml-2 flex flex-wrap items-center gap-1">
      {canClose && (
        <Button size="sm" variant="ghost" className={ACTION} busy={solve.isPending} onClick={() => solve.mutate({ id: note.id, solved: open }, { onError: (error) => toast(error.message, 'error') })}>
          {open ? <Check aria-hidden className="size-3.5" /> : <RotateCcw aria-hidden className="size-3.5" />}
          {open ? t('Solved') : t('Open again')}
        </Button>
      )}
      {note.can_edit && (
        <Button size="sm" variant="ghost" className={ACTION} onClick={() => onMode('edit')}>
          <Pencil aria-hidden className="size-3.5" /> {t('Edit')}
        </Button>
      )}
      {note.can_delete && (
        <Button size="sm" variant="ghost" className={ACTION} onClick={() => onMode('delete')}>
          <Trash2 aria-hidden className="size-3.5" /> {t('Delete')}
        </Button>
      )}
    </div>
  );
}

function EditNote({ note, onDone }: { note: NoteRecord; onDone: () => void }) {
  const change = useChangeNote();
  const toast = useToast();
  const [body, setBody] = useState(note.body);
  const [asks, setAsks] = useState(note.needs_answer);
  const same = body.trim() === note.body && asks === note.needs_answer;
  const save = () => change.mutate({ id: note.id, body: { body: body.trim(), needs_answer: asks } }, { onSuccess: onDone, onError: (error) => toast(error.message, 'error') });
  return (
    <div className="grid gap-2">
      <CommentBox label={t('Change the comment')} project={note.project} value={body} onChange={setBody} onSend={save} onCancel={onDone} />
      <div className="flex flex-wrap items-center gap-2">
        <NeedsAnswer checked={asks} onChange={setAsks} />
        <span className="flex-1" />
        <Button size="sm" variant="ghost" onClick={onDone}>
          {t('Cancel')}
        </Button>
        <Button size="sm" variant="primary" busy={change.isPending} disabled={!body.trim() || same} onClick={save}>
          {t('Save')}
        </Button>
      </div>
    </div>
  );
}

function DeleteNote({ note, onCancel }: { note: NoteRecord; onCancel: () => void }) {
  const remove = useRemoveNote();
  const toast = useToast();
  return (
    <div role="group" aria-label={t('Delete the comment')} className="flex flex-wrap items-center gap-2 text-[13px] text-ink-soft">
      {t('Delete this comment? Nobody sees it any more.')}
      <Button size="sm" variant="danger" busy={remove.isPending} onClick={() => remove.mutate(note.id, { onError: (error) => toast(error.message, 'error') })}>
        {t('Delete')}
      </Button>
      <Button size="sm" variant="ghost" onClick={onCancel}>
        {t('Cancel')}
      </Button>
    </div>
  );
}
