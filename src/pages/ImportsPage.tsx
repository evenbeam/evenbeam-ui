import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { useImports } from '../api/queries';
import type { ImportRecord } from '../api/types';
import { ArchiveButton } from '../archive/ArchiveButton';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, EmptyState, ErrorState, Spinner, Table, Td, Th } from '../components/ui';
import { DataShell } from '../data/DataShell';
import { t } from '../i18n';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';

/** Files with real questions of users, and how far the review of each one is. */
export function ImportsPage() {
  const imports = useImports();
  const canWrite = useCanWrite('asset.write');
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
        <Card className="p-5">
          <Table aria-label={t('Imports')}>
            <thead>
              <tr>
                <Th>{t('File')}</Th>
                <Th>{t('Records')}</Th>
                <Th>{t('State')}</Th>
                <Th>{t('Added')}</Th>
                <Th>
                  <span className="sr-only">{t('Actions')}</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {imports.data.map((item) => (
                <ImportLine key={item.id} item={item} canWrite={canWrite} />
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </DataShell>
  );
}

function ImportLine({ item, canWrite }: { item: ImportRecord; canWrite: boolean }) {
  const { pending, accepted, rejected } = item.counts;
  const open = item.mapping === null || pending > 0;
  return (
    <tr>
      <Td className="font-semibold text-strong">
        {item.mapping === null ? (
          item.filename
        ) : (
          <Link to={`/imports/${item.id}`} className="hover:underline">
            {item.filename}
          </Link>
        )}
      </Td>
      <Td className="font-mono text-xs">{item.records}</Td>
      <Td>{item.mapping === null ? t('the fields are not matched yet') : pending > 0 ? t('{0} wait for the review', pending) : t('{0} added, {1} rejected', accepted, rejected)}</Td>
      <Td>
        {item.created_by ?? t('unknown')} · {formatDate(item.created_at)}
      </Td>
      <Td>
        {canWrite && (
          <span className="flex justify-end gap-1.5">
            <Link to={open ? `/imports/${item.id}/review` : `/imports/${item.id}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, open ? BUTTON_VARIANTS.primary : BUTTON_VARIANTS.secondary)}>
              {item.mapping === null ? t('Match the fields') : pending > 0 ? t('Continue the review') : t('Open')}
            </Link>
            <ArchiveButton small thing={{ kind: 'import', key: String(item.id) }} name={item.filename} />
          </span>
        )}
      </Td>
    </tr>
  );
}
