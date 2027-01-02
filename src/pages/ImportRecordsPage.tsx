import { Play } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { useImport, useImportRecords } from '../api/queries';
import type { CandidateStatus, ImportDetail } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, Chips, EmptyState, ErrorState, Pager, SearchBox, Spinner, Table, Th } from '../components/ui';
import { DataShell } from '../data/DataShell';
import { t } from '../i18n';
import { ClosedRecord, OpenRecord } from '../imports/RecordRows';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';
import { useDebounced } from '../studio/useDebounced';

const PAGE = 20;

/** All records of one import: search, read whole, correct. */
export function ImportRecordsPage() {
  const id = Number(useParams().id);
  const detail = useImport(id);
  const canWrite = useCanWrite('asset.write');
  const data = detail.data;
  if (data && data.mapping === null && canWrite) return <Navigate to={`/imports/${id}/review`} replace />;
  return (
    <DataShell
      title={data?.filename ?? t('Import')}
      line={data && [t('{0} records', data.counts.pending + data.counts.accepted + data.counts.rejected), data.created_by, formatAgo(data.created_at)].filter(Boolean).join(' · ')}
      back={{ to: '/imports', label: t('From production') }}
      actions={
        canWrite &&
        Boolean(data?.counts.pending) && (
          <Link to={`/imports/${id}/review`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
            <Play aria-hidden className="size-4" /> {t('Review one by one')}
          </Link>
        )
      }
    >
      {detail.error ? <ErrorState error={detail.error} /> : data ? <Records key={id} detail={data} canWrite={canWrite} /> : <Spinner />}
    </DataShell>
  );
}

function Records({ detail, canWrite }: { detail: ImportDetail; canWrite: boolean }) {
  const [status, setStatus] = useState<CandidateStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const records = useImportRecords(detail.id, { status, search: useDebounced(search, 250), offset, limit: PAGE });
  const { pending, accepted, rejected } = detail.counts;
  const rows = records.data?.records ?? [];
  const fields = Object.keys(detail.mapping?.fields ?? rows[0]?.fields ?? {});
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-[18px] py-3.5">
        <Chips
          label={t('State')}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setOffset(0);
          }}
          options={[
            { value: 'all', label: `${t('All')} ${pending + accepted + rejected}` },
            { value: 'pending', label: `${t('Waiting')} ${pending}` },
            { value: 'accepted', label: `${t('Added')} ${accepted}` },
            { value: 'rejected', label: `${t('Rejected')} ${rejected}` },
          ]}
        />
        <SearchBox
          label={t('Find in the records')}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setOffset(0);
          }}
        />
      </div>
      {records.error ? (
        <ErrorState error={records.error} />
      ) : !records.data ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title={t('No record here.')} />
      ) : (
        <Table aria-label={t('Records')}>
          <thead>
            <tr>
              <Th>#</Th>
              {fields.map((field) => (
                <Th key={field}>{field}</Th>
              ))}
              <Th>{t('State')}</Th>
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((record, index) => {
              const number = offset + index + 1;
              return record.id === open ? (
                <OpenRecord key={record.id} record={record} number={number} fields={fields} canWrite={canWrite} onClose={() => setOpen(null)} onNext={index < rows.length - 1 ? () => setOpen(rows[index + 1].id) : undefined} />
              ) : (
                <ClosedRecord key={record.id} record={record} number={number} fields={fields} canWrite={canWrite} onOpen={() => setOpen(record.id)} />
              );
            })}
          </tbody>
        </Table>
      )}
      {(records.data?.total ?? 0) > PAGE && (
        <div className="border-t border-line px-[18px] py-2.5">
          <Pager offset={offset} limit={PAGE} total={records.data!.total} onChange={setOffset} />
        </div>
      )}
    </Card>
  );
}
