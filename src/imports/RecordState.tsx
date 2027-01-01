import { Link } from 'react-router';
import type { ImportedRecord } from '../api/types';
import { StateChip } from '../components/ui';
import { DataPath } from '../data/DataPath';
import { t } from '../i18n';

/** Where a record stands. One in a dataset names the version that took it. */
export function RecordState({ record }: { record: ImportedRecord }) {
  if (record.status === 'rejected') return <StateChip tone="bad">{t('REJECTED')}</StateChip>;
  if (record.status === 'pending') return <StateChip tone="wait">{t('WAITS')}</StateChip>;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <StateChip tone="good">{t('ADDED')}</StateChip>
      {record.place && (
        <Link to={DataPath.asset('dataset', record.place.dataset_id, record.place.number)} className="text-[13px] text-link hover:underline">
          {record.place.name} v{record.place.number}
        </Link>
      )}
    </span>
  );
}
