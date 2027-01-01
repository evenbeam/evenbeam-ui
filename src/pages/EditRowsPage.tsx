import { useParams, useSearchParams } from 'react-router';
import { useAsset } from '../api/queries';
import { ErrorState, Spinner } from '../components/ui';
import { useRows } from '../data/api';
import { DataPath } from '../data/DataPath';
import { DataShell } from '../data/DataShell';
import { RowsEditor } from '../data/RowsEditor';
import { t } from '../i18n';

/** Changes the rows of a dataset. The result is a new version. */
export function EditRowsPage() {
  const id = Number(useParams().id);
  const [params] = useSearchParams();
  const detail = useAsset(id);
  const asset = detail.data;
  const newest = asset?.latest?.number ?? null;
  const number = Number(params.get('v')) || newest;
  const rows = useRows(id, number);
  const error = detail.error ?? rows.error;
  return (
    <DataShell
      title={t('Edit rows')}
      back={{ to: DataPath.asset('dataset', id, number), label: asset?.name ?? t('Dataset') }}
      line={newest !== null && number !== null ? t('You change version {0}. It stays as it is: your changes become version {1}.', number, newest + 1) : undefined}
    >
      {error ? <ErrorState error={error} /> : asset && rows.data && newest !== null ? <RowsEditor key={`${id}@${number}`} asset={asset} initial={rows.data} newest={newest} /> : <Spinner />}
    </DataShell>
  );
}
