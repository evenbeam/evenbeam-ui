import { useMemo, useState } from 'react';
import { ErrorState, Pager, SearchBox, Spinner } from '../components/ui';
import { t } from '../i18n';
import { useRows } from './api';
import { Rows } from './Rows';
import { RowsTable } from './RowsTable';

const PAGE = 20;

/** The rows of one dataset version, with a search and in pages. */
export function RowsView({ id, number }: { id: number; number: number }) {
  const rows = useRows(id, number);
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const found = useMemo(() => Rows.matching(rows.data ?? [], search), [rows.data, search]);
  if (rows.error) return <ErrorState error={rows.error} />;
  if (!rows.data) return <Spinner />;
  return (
    <>
      <SearchBox
        label={t('Find in the rows')}
        value={search}
        onChange={(value) => {
          setSearch(value);
          setOffset(0);
        }}
      />
      <RowsTable label={t('Rows')} rows={rows.data} indexes={found.slice(offset, offset + PAGE)} />
      {found.length === 0 && <p className="text-sm text-ink-muted">{t('No row has these words.')}</p>}
      <Pager offset={offset} limit={PAGE} total={found.length} onChange={setOffset} />
    </>
  );
}
