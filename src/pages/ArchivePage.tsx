import { useState } from 'react';
import { useArchive, useArchived } from '../api/archive';
import { useProjects, useUpdateProject } from '../api/queries';
import type { ArchivedThing } from '../api/types';
import { Button, Card, Chips, EmptyState, ErrorState, Spinner, Table, Td, Th, useToast } from '../components/ui';
import { DataShell } from '../data/DataShell';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';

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
  const things = archived.data ?? [];
  const shown = things.filter((thing) => filter === 'all' || thing.kind === filter);
  const restore = (thing: ArchivedThing) =>
    archive.mutate(
      { kind: thing.kind, key: thing.key, project: thing.project, archived: false },
      { onSuccess: () => toast(t('{0} is back.', thing.name), 'success'), onError: (error) => toast(error.message, 'error') },
    );
  return (
    <DataShell title={t('Archive')} line={t('Nothing is deleted. Bring a thing back at any time.')}>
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
                        <Td className="text-right">
                          <Button size="sm" aria-label={t('Bring back {0}', thing.name)} onClick={() => restore(thing)}>
                            {t('Bring back')}
                          </Button>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </>
            )}
          </Card>
          <ArchivedProjects />
        </>
      )}
    </DataShell>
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
