import { Play } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { useImport, useImportRecords } from '../api/queries';
import type { CandidateStatus, ImportDetail } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, Chips, ErrorState, Pager, SearchBox, Spinner, Table, Td, Th } from '../components/ui';
import { DataShell } from '../data/DataShell';
import { t } from '../i18n';
import { RecordState } from '../imports/RecordState';
import { RecordTexts } from '../imports/RecordTexts';
import { RecordWindow } from '../imports/RecordWindow';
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
      back={{ to: '/imports', label: t('From production') }}
      actions={
        canWrite &&
        Boolean(data?.counts.pending) && (
          <Link to={`/imports/${id}/review`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
            <Play aria-hidden className="size-4" /> {t('Continue the review')}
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
  const at = rows.findIndex((record) => record.id === open);
  const fields = Object.keys(detail.mapping?.fields ?? rows[0]?.fields ?? {});
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
        <p className="text-sm text-ink-muted">{t('No record here.')}</p>
      ) : (
        <Table aria-label={t('Records')}>
          <thead>
            <tr>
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
            {rows.map((record) => {
              const texts = RecordTexts.of(record.fields);
              return (
                <tr key={record.id} className="align-top">
                  {fields.map((field) => (
                    <Td key={field} className="max-w-md">
                      <span className="line-clamp-2 [overflow-wrap:anywhere]">{texts[field] || <span className="text-ink-muted">{t('empty')}</span>}</span>
                    </Td>
                  ))}
                  <Td>
                    <RecordState record={record} />
                  </Td>
                  <Td className="text-right">
                    <button type="button" aria-label={t('Open the record {0}', record.trace_id)} onClick={() => setOpen(record.id)} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary)}>
                      {canWrite && record.status !== 'accepted' ? t('Edit') : t('Open')}
                    </button>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <Pager offset={offset} limit={PAGE} total={records.data?.total ?? 0} onChange={setOffset} />
      {at >= 0 && (
        <RecordWindow
          record={rows[at]}
          canWrite={canWrite}
          onPrevious={at > 0 ? () => setOpen(rows[at - 1].id) : null}
          onNext={at < rows.length - 1 ? () => setOpen(rows[at + 1].id) : null}
          onClose={() => setOpen(null)}
        />
      )}
    </Card>
  );
}
