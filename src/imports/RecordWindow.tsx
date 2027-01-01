import { ChevronLeft, ChevronRight, Pencil, Undo2, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useUpdateCandidate } from '../api/queries';
import type { ImportedRecord } from '../api/types';
import { Button, BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Modal, TextAreaField, useToast } from '../components/ui';
import { DataPath } from '../data/DataPath';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { RecordState } from './RecordState';
import { RecordTexts } from './RecordTexts';

interface RecordWindowProps {
  record: ImportedRecord;
  canWrite: boolean;
  /** Null: no record on that side of the page. */
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  onClose: () => void;
}

/** One record of an import, whole. A record that is not in a dataset can be edited here. */
export function RecordWindow({ record, canWrite, onPrevious, onNext, onClose }: RecordWindowProps) {
  return (
    <Modal wide title={t('Record {0}', record.trace_id)} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <RecordState record={record} />
          <span className="flex-1" />
          <Button size="sm" aria-label={t('Previous record')} disabled={!onPrevious} onClick={() => onPrevious?.()}>
            <ChevronLeft aria-hidden className="size-4" />
          </Button>
          <Button size="sm" aria-label={t('Next record')} disabled={!onNext} onClick={() => onNext?.()}>
            <ChevronRight aria-hidden className="size-4" />
          </Button>
        </div>
        {canWrite && record.status !== 'accepted' ? <EditRecord key={record.id} record={record} /> : <ReadRecord record={record} canWrite={canWrite} />}
      </div>
    </Modal>
  );
}

function ReadRecord({ record, canWrite }: { record: ImportedRecord; canWrite: boolean }) {
  return (
    <>
      <dl className="flex flex-col gap-4">
        {Object.entries(RecordTexts.of(record.fields)).map(([field, text]) => (
          <div key={field} className="flex flex-col gap-1">
            <dt className="text-[13px] text-ink-muted">{field}</dt>
            <dd className="rounded-lg bg-well px-3 py-2 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{text || t('empty')}</dd>
          </div>
        ))}
      </dl>
      {canWrite && record.place && (
        <Link to={`${DataPath.asset('dataset', record.place.dataset_id)}/edit`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary, 'self-start')}>
          <Pencil aria-hidden className="size-4" /> {t('Edit it in {0}', record.place.name)}
        </Link>
      )}
    </>
  );
}

function EditRecord({ record }: { record: ImportedRecord }) {
  const update = useUpdateCandidate(record.import_id);
  const toast = useToast();
  const [texts, setTexts] = useState(() => RecordTexts.of(record.fields));
  const fields = RecordTexts.changed(record.fields, texts);
  const fail = (error: Error) => toast(error.message, 'error');
  const rejected = record.status === 'rejected';
  return (
    <>
      {Object.keys(texts).map((field) => (
        <TextAreaField key={field} label={field} rows={RecordTexts.rows(texts[field])} value={texts[field]} onChange={(event) => setTexts({ ...texts, [field]: event.target.value })} />
      ))}
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" disabled={fields === null} busy={update.isPending} onClick={() => update.mutate({ id: record.id, fields: fields! }, { onSuccess: () => toast(t('Record saved.'), 'success'), onError: fail })}>
          {t('Save')}
        </Button>
        <Button disabled={update.isPending} onClick={() => update.mutate({ id: record.id, status: rejected ? 'pending' : 'rejected', ...(fields && { fields }) }, { onError: fail })}>
          {rejected ? <Undo2 aria-hidden className="size-4" /> : <X aria-hidden className="size-4" />} {rejected ? t('Back to the review') : t('Reject')}
        </Button>
      </div>
    </>
  );
}
