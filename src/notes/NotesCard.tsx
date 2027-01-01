import { useNotes } from '../api/queries';
import type { NoteTarget } from '../api/types';
import { useAccess } from '../auth/session';
import { Card, CardHeader, EmptyState, ErrorState, Spinner } from '../components/ui';
import { t } from '../i18n';
import { NewComment } from './NewComment';
import { Talk } from './Talk';
import { Talks } from './Talks';
import { useNamesMe } from './useNamesMe';

/**
 * Comments on a gate run or an own gate. Every member of the project reads
 * them; a reviewer or more writes them. The author changes and deletes an own
 * comment, a lead deletes every comment. A comment can ask for an answer: it
 * stays in the inbox until solved.
 */
export function NotesCard({ project, team, kind, target, title }: { project: string; team: string | null; kind: NoteTarget; target: string; title: string }) {
  const notes = useNotes(project, kind, target);
  const canWrite = useAccess()?.canIn('note.write', team, project) ?? false;
  const namesMe = useNamesMe();
  const talks = Talks.of(notes.data ?? []);
  const open = talks.filter((talk) => Talks.isOpen(talk)).length;
  return (
    <Card>
      <CardHeader title={title} note={open > 0 ? t('{0} need an answer', open) : talks.length ? String(talks.length) : undefined} />
      {notes.error ? (
        <ErrorState error={notes.error} />
      ) : notes.isPending ? (
        <Spinner />
      ) : talks.length === 0 ? (
        <EmptyState title={t('No comments yet.')} />
      ) : (
        <ul className="flex flex-col gap-1 border-t border-line p-2">
          {talks.map((talk) => (
            <Talk key={talk.first.id} talk={talk} canWrite={canWrite} namesMe={namesMe(talk)} />
          ))}
        </ul>
      )}
      {canWrite && (
        <div className="border-t border-line p-4">
          <NewComment project={project} kind={kind} target={target} />
        </div>
      )}
    </Card>
  );
}
