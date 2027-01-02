import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useImports } from '../api/queries';
import type { ImportRecord } from '../api/types';
import { ArchiveButton } from '../archive/ArchiveButton';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, EmptyState, ErrorState, Pager, Spinner, Table, Td, Th } from '../components/ui';
import { DataShell } from '../data/DataShell';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';

const PAGE = 20;

/** Files with real questions of users, and how far the review of each one is. */
export function ImportsPage() {
  const imports = useImports();
  const canWrite = useCanWrite('asset.write');
  const [offset, setOffset] = useState(0);
  const add = canWrite && (
    <Link to="/imports/new" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
      <Plus aria-hidden className="size-4" /> {t('New import')}
    </Link>
  );
  return (
    <DataShell title={t('From production')} line={t('Real questions of your users, turned into rows of a dataset.')} actions={Boolean(imports.data?.length) && add}>
      {imports.error ? (
        <ErrorState error={imports.error} />
      ) : !imports.data ? (
        <Spinner />
      ) : imports.data.length === 0 ? (
        <Card>
          <EmptyState title={t('No imports yet.')}>
            {t('Export the records from Langfuse or OpenTelemetry and choose the file here. We read the file only and connect to nothing.')}
            {add && <span className="mt-4 flex justify-center">{add}</span>}
          </EmptyState>
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden">
            <Table aria-label={t('Imports')}>
              <thead>
                <tr>
                  <Th className="pl-[18px]">{t('File')}</Th>
                  <Th>{t('Records')}</Th>
                  <Th className="w-[28%]">{t('Added, rejected, waiting')}</Th>
                  <Th>{t('Dataset')}</Th>
                  <Th>{t('Added by')}</Th>
                  <Th>
                    <span className="sr-only">{t('Actions')}</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {imports.data.slice(offset, offset + PAGE).map((item) => (
                  <ImportLine key={item.id} item={item} canWrite={canWrite} />
                ))}
              </tbody>
            </Table>
          </Card>
          <Pager offset={offset} limit={PAGE} total={imports.data.length} onChange={setOffset} />
        </>
      )}
    </DataShell>
  );
}

const FORMAT: Record<ImportRecord['format'], string> = { langfuse: 'Langfuse', otel: 'OpenTelemetry', jsonl: 'JSONL' };

function ImportLine({ item, canWrite }: { item: ImportRecord; canWrite: boolean }) {
  const { pending, accepted, rejected } = item.counts;
  const open = item.mapping === null || pending > 0;
  return (
    <tr>
      <Td className="py-3 pl-[18px]">
        {item.mapping === null ? (
          <span className="text-sm font-semibold text-strong">{item.filename}</span>
        ) : (
          <Link to={`/imports/${item.id}`} className="text-sm font-semibold text-strong hover:underline">
            {item.filename}
          </Link>
        )}
        <span className="block text-xs text-ink-muted">{FORMAT[item.format]}</span>
      </Td>
      <Td>{item.records}</Td>
      <Td className="pr-8">
        {item.mapping === null ? (
          <span className="text-ink-muted">{t('the fields are not matched yet')}</span>
        ) : (
          <span className="flex flex-col gap-1.5">
            <span aria-hidden className="eb-art-play flex h-[7px] gap-0.5">
              {[
                [accepted, 'bg-pass-bar'],
                [rejected, 'bg-fail-bar'],
                [pending, 'bg-primary-500'],
              ].map(([count, colour]) => Number(count) > 0 && <span key={colour} className={cn('eb-art-grow rounded-[3px]', colour)} style={{ flexGrow: Number(count) }} />)}
            </span>
            <span className="text-xs text-ink-muted">{[t('{0} added', accepted), rejected > 0 && t('{0} rejected', rejected), pending > 0 && t('{0} wait', pending)].filter(Boolean).join(', ')}</span>
          </span>
        )}
      </Td>
      <Td>{item.datasets?.join(', ') || <span className="text-ink-muted">–</span>}</Td>
      <Td className="whitespace-nowrap text-ink-muted">
        {item.created_by ?? t('unknown')}, {formatAgo(item.created_at)}
      </Td>
      <Td className="pr-[18px]">
        <span className="flex items-center justify-end gap-1.5">
          <Link to={canWrite && open ? `/imports/${item.id}/review` : `/imports/${item.id}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, canWrite && open ? BUTTON_VARIANTS.primary : BUTTON_VARIANTS.secondary)}>
            {canWrite && open ? (item.mapping === null ? t('Match the fields') : t('Continue')) : t('Open')}
          </Link>
          {canWrite && <ArchiveButton small thing={{ kind: 'import', key: String(item.id) }} name={item.filename} />}
        </span>
      </Td>
    </tr>
  );
}
