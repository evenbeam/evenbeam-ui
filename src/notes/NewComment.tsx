import { useState, type SyntheticEvent } from 'react';
import { useAddNote } from '../api/queries';
import type { NoteTarget } from '../api/types';
import { Button, useToast } from '../components/ui';
import { t } from '../i18n';
import { CommentBox } from './CommentBox';

interface NewCommentProps {
  project: string;
  kind: NoteTarget;
  target: string;
  /** The first comment of the talk that this one answers. */
  answers?: number;
  onDone?: () => void;
  onCancel?: () => void;
}

/** Writes a comment, or an answer to one. */
export function NewComment({ project, kind, target, answers, onDone, onCancel }: NewCommentProps) {
  const add = useAddNote();
  const toast = useToast();
  const [body, setBody] = useState('');
  const [asks, setAsks] = useState(false);
  const isAnswer = answers !== undefined;
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!body.trim() || add.isPending) return;
    add.mutate(
      { project, body: { target_kind: kind, target, body: body.trim(), needs_answer: asks, answers: answers ?? null } },
      {
        onSuccess: () => {
          setBody('');
          setAsks(false);
          onDone?.();
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };
  return (
    <form onSubmit={submit} className="grid gap-3">
      <CommentBox label={isAnswer ? t('Your answer') : t('New comment')} project={project} value={body} onChange={setBody} onSend={submit} onCancel={onCancel} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {!isAnswer && <NeedsAnswer checked={asks} onChange={setAsks} />}
        <span className="flex-1" />
        {onCancel && (
          <Button size="sm" variant="ghost" onClick={onCancel}>
            {t('Cancel')}
          </Button>
        )}
        <Button type="submit" size="sm" variant="primary" busy={add.isPending} disabled={!body.trim()}>
          {isAnswer ? t('Answer') : t('Comment')}
        </Button>
      </div>
    </form>
  );
}

export function NeedsAnswer({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-8 items-center gap-2 text-[13px] text-ink-soft">
      <input type="checkbox" className="size-4 accent-[var(--color-primary-600)]" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {t('Needs an answer')}
    </label>
  );
}
