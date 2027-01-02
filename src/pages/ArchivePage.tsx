import { Trash2, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useArchive, useArchived, useDeleteForGood } from '../api/archive';
import { useProjects, useUpdateProject } from '../api/queries';
import type { ArchivedThing } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, Chips, EmptyState, ErrorState, Menu, Modal, PageHeader, SearchBox, Spinner, Table, Td, Th, useToast } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { formatAgo, formatDay } from '../lib/format';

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
type Filter = 'all' | 'project' | ArchivedThing['kind'];

/** A line of the archive; a whole project is one too, with all that is in it. */
interface Row {
  key: string;
  name: string;
  kind: Filter;
  what: string;
  project: string | null;
  archivedAt: string | null;
  deletedOn: string | null;
  by: string | null;
  reason: string;
  restore: () => void;
  remove?: () => void;
}

/** Everything that was put away, and the way back (canvas: Archive). */
export function ArchivePage() {
  const archived = useArchived(true);
  const archive = useArchive();
  const projects = useProjects(true).data ?? [];
  const update = useUpdateProject();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [leaving, setLeaving] = useState<ArchivedThing | null>(null);
  const admin = useAccess()?.canAdmin('platform.admin') ?? false;
  const done = (name: string) => ({ onSuccess: () => toast(t('{0} is back.', name), 'success'), onError: (error: Error) => toast(error.message, 'error') });
  const rows: Row[] = [
    ...(archived.data ?? []).map((thing) => ({
      key: `${thing.kind}/${thing.project}/${thing.key}`,
      name: thing.name,
      kind: thing.kind,
      what: KINDS.find(([kind]) => kind === thing.kind)?.[1] ?? thing.kind,
      project: thing.project,
      archivedAt: thing.archived_at,
      deletedOn: thing.deleted_on ?? null,
      by: thing.archived_by ?? null,
      reason: thing.reason ?? '',
      restore: () => archive.mutate({ kind: thing.kind, key: thing.key, project: thing.project, archived: false }, done(thing.name)),
      remove: admin && thing.kind !== 'team' ? () => setLeaving(thing) : undefined,
    })),
    ...projects
      .filter((project) => project.archived)
      .map((project) => ({
        key: `project/${project.slug}`,
        name: project.name,
        kind: 'project' as const,
        what: t('Project'),
        project: null,
        archivedAt: null,
        deletedOn: null,
        by: null,
        reason: '',
        restore: () => update.mutate({ slug: project.slug, archived: false }, done(project.name)),
      })),
  ];
  const wanted = search.trim().toLowerCase();
  const shown = rows.filter((row) => (filter === 'all' || row.kind === filter) && `${row.name} ${row.project ?? ''}`.toLowerCase().includes(wanted));
  const kinds: [Filter, string][] = [...KINDS.map(([kind, , many]): [Filter, string] => [kind, many]), ['project', t('Projects')]];
  return (
    <Page>
      <PageHeader title={t('Archive')} description={t('Bring a thing back until its day. After it, the thing is gone for good.')} />
      {archived.error ? (
        <ErrorState error={archived.error} />
      ) : !archived.data ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState title={t('Nothing is archived.')} />
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Chips
              label={t('Kind')}
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all' as Filter, label: t('All {0}', rows.length) },
                ...kinds.flatMap(([kind, many]) => {
                  const count = rows.filter((row) => row.kind === kind).length;
                  return count ? [{ value: kind, label: `${many} ${count}` }] : [];
                }),
              ]}
            />
            <SearchBox label={t('Find in the archive')} value={search} onChange={setSearch} />
          </div>
          <Card className="overflow-hidden">
            <Table aria-label={t('Archive')}>
              <thead>
                <tr>
                  <Th>{t('Name')}</Th>
                  <Th>{t('Kind')}</Th>
                  <Th>{t('Archived by')}</Th>
                  <Th>{t('Why')}</Th>
                  <Th>{t('Deleted on')}</Th>
                  <Th>
                    <span className="sr-only">{t('Actions')}</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={row.key}>
                    <Td>
                      <span className="block font-semibold text-strong">{row.name}</span>
                      {row.project && <span className="text-xs text-ink-muted">{row.project}</span>}
                    </Td>
                    <Td>{row.what}</Td>
                    <Td className="text-ink-muted">{[row.by, row.archivedAt && formatAgo(row.archivedAt)].filter(Boolean).join(', ') || '–'}</Td>
                    <Td className="max-w-72 truncate text-ink-muted" title={row.reason}>
                      {row.reason}
                    </Td>
                    <Td className="text-ink-muted">{row.deletedOn ? formatDay(row.deletedOn) : t('stays')}</Td>
                    <Td>
                      <span className="flex items-center justify-end gap-1.5">
                        <Button size="sm" aria-label={t('Bring back {0}', row.name)} onClick={row.restore}>
                          <Undo2 aria-hidden className="size-3.5" /> {t('Bring back')}
                        </Button>
                        {row.remove && <Menu label={t('More for {0}', row.name)} items={[{ label: t('Delete for good'), Icon: Trash2, onSelect: row.remove, danger: true }]} />}
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {shown.length === 0 && <EmptyState title={t('Nothing matches.')} />}
          </Card>
          {leaving && <DeleteForGood thing={leaving} onDone={() => setLeaving(null)} />}
        </>
      )}
    </Page>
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
    <Modal size="md" title={t('Delete {0} for good?', thing.name)} onClose={onDone}>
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
