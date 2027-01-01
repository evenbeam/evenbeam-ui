import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useProjectNotes } from '../api/queries';
import type { NoteRecord } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, EmptyState, ErrorState, Modal, Segmented, SelectField, Spinner } from '../components/ui';
import { t } from '../i18n';
import { NewComment } from './NewComment';
import { Talk } from './Talk';
import { Talks } from './Talks';
import { useNamesMe } from './useNamesMe';

interface AgentCommentsProps {
  project: string;
  team: string | null;
  agent: string;
  /** The version numbers, newest first. */
  versions: number[];
  /** The version that the page shows. */
  shown: number;
}

type Filter = 'all' | 'open' | 'mine';

/** The comments of one agent and of its versions, from all comments of the project. */
export function notesOfAgent(notes: NoteRecord[] | undefined, agent: string): NoteRecord[] {
  return (notes ?? []).filter((note) => (note.target_kind === 'agent' && note.target === agent) || (note.target_kind === 'version' && note.target.split('@')[0] === agent));
}

/** Every talk on the agent and its versions; the ones that are open come first. */
export function AgentComments({ project, team, agent, versions, shown }: AgentCommentsProps) {
  const notes = useProjectNotes(project);
  const canWrite = useAccess()?.canIn('note.write', team, project) ?? false;
  const namesMe = useNamesMe();
  const [filter, setFilter] = useState<Filter>('all');
  const [writing, setWriting] = useState(false);
  if (notes.error) return <ErrorState error={notes.error} />;
  if (notes.isPending) return <Spinner />;
  const all = Talks.of(notesOfAgent(notes.data, agent)).sort((a, b) => Number(Talks.isOpen(b)) - Number(Talks.isOpen(a)) || b.first.id - a.first.id);
  const groups = { all, open: all.filter((talk) => Talks.isOpen(talk)), mine: all.filter(namesMe) };
  const talks = groups[filter];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<Filter>
          label={t('Comments')}
          options={[
            { value: 'all', label: t('All {0}', groups.all.length) },
            { value: 'open', label: t('Open {0}', groups.open.length) },
            { value: 'mine', label: t('Names me {0}', groups.mine.length) },
          ]}
          value={filter}
          onChange={setFilter}
        />
        {canWrite && (
          <Button variant="primary" onClick={() => setWriting(true)}>
            <Plus aria-hidden className="size-4" /> {t('New comment')}
          </Button>
        )}
      </div>
      <Card>
        {talks.length === 0 ? (
          <EmptyState title={all.length === 0 ? t('No comments yet.') : t('No comment here.')} />
        ) : (
          <ul className="flex flex-col gap-1 p-2">
            {talks.map((talk) => (
              <Talk key={talk.first.id} talk={talk} canWrite={canWrite} namesMe={namesMe(talk)} about={<span className="font-mono">{aboutOf(talk.first)}</span>} />
            ))}
          </ul>
        )}
      </Card>
      {writing && <WriteWindow project={project} agent={agent} versions={versions} shown={shown} onDone={() => setWriting(false)} />}
    </>
  );
}

function aboutOf(note: NoteRecord): string {
  const number = note.target.split('@')[1];
  return number ? t('version v{0}', number.replace(/^v/, '')) : t('the agent');
}

function WriteWindow({ project, agent, versions, shown, onDone }: { project: string; agent: string; versions: number[]; shown: number; onDone: () => void }) {
  const [version, setVersion] = useState(String(shown));
  return (
    <Modal title={t('New comment')} onClose={onDone}>
      <div className="flex flex-col gap-4">
        <SelectField label={t('About')} value={version} onChange={(event) => setVersion(event.target.value)}>
          {versions.map((number) => (
            <option key={number} value={String(number)}>
              {t('version v{0}', number)}
            </option>
          ))}
          <option value="">{t('the agent')}</option>
        </SelectField>
        <NewComment project={project} kind={version ? 'version' : 'agent'} target={version ? `${agent}@${version}` : agent} onDone={onDone} onCancel={onDone} />
      </div>
    </Modal>
  );
}
