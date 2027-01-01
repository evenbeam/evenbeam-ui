import { useState } from 'react';
import { useArchive, useArchived, useDeleteForGood } from '../api/archive';
import { useProjects, useUpdateProject } from '../api/queries';
import type { ArchivedThing } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, Chips, EmptyState, ErrorState, Modal, Spinner, Table, Td, Th, useToast } from '../components/ui';
import { DataShell } from '../data/DataShell';
import { t } from '../i18n';
import { formatAgo, formatDate } from '../lib/format';

const KINDS: [kind: ArchivedThing['kind'], one: string, many: string][] = [
  ['agent', t('Agent'), t('Agents')],
  ['asset', t('Dataset or document'), t('Datasets and documents')],
  ['prompt', t('Prompt'), t('Prompts')],
  ['workflow', t('Workflow'), t('Workflows')],
  ['import', t('Import'), t('Imports')],
  ['suite', t('Own gate'), t('Own gates')],
  ['check_service', t('Check service'), t('Check services')],
  ['team', t('Team'), t('Teams')],
];
type Filter = 'all' | ArchivedThing['kind'];

/** Everything that was put away, and the way back. */
export function ArchivePage() {
  const archived = useArchived(true);
  const archive = useArchive();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const [leaving, setLeaving] = useState<ArchivedThing | null>(null);
  const admin = useAccess()?.canAdmin('platform.admin') ?? false;
  const things = archived.data ?? [];
  const shown = things.filter((thing) => filter === 'all' || thing.kind === filter);
  const restore = (thing: ArchivedThing) =>
    archive.mutate(
      { kind: thing.kind, key: thing.key, project: thing.project, archived: false },
      { onSuccess: () => toast(t('{0} is back.', thing.name), 'success'), onError: (error) => toast(error.message, 'error') },
    );
  return (
    <DataShell title={t('Archive')} line={t('Bring a thing back until its day. After it, the thing is gone for good.')}>
      {archived.error ? (
        <ErrorState error={archived.error} />
      ) : !archived.data ? (
        <Spinner />
      ) : (
        <>
          <Card className="flex flex-col gap-4 p-5">
            {things.length === 0 ? (
              <EmptyState title={t('Nothing is archived.')} />
            ) : (
              <>
                <Chips
                  label={t('Kind')}
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: 'all' as Filter, label: `${t('All')} ${things.length}` },
                    ...KINDS.flatMap(([kind, , many]) => {
                      const count = things.filter((thing) => thing.kind === kind).length;
                      return count ? [{ value: kind as Filter, label: `${many} ${count}` }] : [];
                    }),
                  ]}
                />
                <Table aria-label={t('Archive')}>
                  <thead>
                    <tr>
                      <Th>{t('Name')}</Th>
                      <Th>{t('What')}</Th>
                      <Th>{t('Project')}</Th>
                      <Th>{t('Archived')}</Th>
                      <Th>{t('Deleted on')}</Th>
                      <Th>
                        <span className="sr-only">{t('Actions')}</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((thing) => (
                      <tr key={`${thing.kind}/${thing.project}/${thing.key}`}>
                        <Td className="font-semibold text-strong">{thing.name}</Td>
                        <Td>{KINDS.find(([kind]) => kind === thing.kind)?.[1]}</Td>
                        <Td>{thing.project ?? '–'}</Td>
                        <Td>{thing.archived_at && formatAgo(thing.archived_at)}</Td>
                        <Td>{thing.deleted_on ? formatDate(thing.deleted_on) : <span className="text-ink-muted">{t('stays')}</span>}</Td>
                        <Td>
                          <div className="flex justify-end gap-1.5">
                            {admin && thing.kind !== 'team' && (
                              <Button size="sm" variant="ghost" aria-label={t('Delete {0} for good', thing.name)} onClick={() => setLeaving(thing)}>
                                {t('Delete for good')}
                              </Button>
                            )}
                            <Button size="sm" aria-label={t('Bring back {0}', thing.name)} onClick={() => restore(thing)}>
                              {t('Bring back')}
                            </Button>
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </>
            )}
          </Card>
          <ArchivedProjects />
          {leaving && <DeleteForGood thing={leaving} onDone={() => setLeaving(null)} />}
        </>
      )}
    </DataShell>
  );
}

function DeleteForGood({ thing, onDone }: { thing: ArchivedThing; onDone: () => void }) {
  const remove = useDeleteForGood();
  const toast = useToast();
  const confirm = () =>
    remove.mutate(
      { kind: thing.kind, key: thing.key, project: thing.project },
      {
        onSuccess: () => {
          toast(t('{0} is gone for good.', thing.name), 'success');
          onDone();
        },
      },
    );
  return (
    <Modal title={t('Delete {0} for good?', thing.name)} onClose={onDone}>
      <div className="flex flex-col gap-4 text-sm text-ink-soft">
        <p>{t('Its versions and its files go away now. Nobody can bring them back, only an old backup has them.')}</p>
        {remove.error && <ErrorState error={remove.error} />}
        <div className="flex justify-end gap-2">
          <Button onClick={onDone}>{t('Cancel')}</Button>
          <Button variant="danger" busy={remove.isPending} onClick={confirm}>
            {t('Delete for good')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** A whole project can also be away, with all that is in it. */
function ArchivedProjects() {
  const projects = (useProjects(true).data ?? []).filter((project) => project.archived);
  const update = useUpdateProject();
  const toast = useToast();
  if (projects.length === 0) return null;
  return (
    <Card className="p-5">
      <Table aria-label={t('Archived projects')}>
        <thead>
          <tr>
            <Th>{t('Project')}</Th>
            <Th>
              <span className="sr-only">{t('Actions')}</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {projects.map((project) => (
            <tr key={project.slug}>
              <Td className="font-semibold text-strong">{project.name}</Td>
              <Td className="text-right">
                <Button
                  size="sm"
                  aria-label={t('Bring back {0}', project.name)}
                  onClick={() => update.mutate({ slug: project.slug, archived: false }, { onSuccess: () => toast(t('{0} is back.', project.name), 'success'), onError: (error) => toast(error.message, 'error') })}
                >
                  {t('Bring back')}
                </Button>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
