import { Check, Undo2, X } from 'lucide-react';
import { useState } from 'react';
import { useUpdateCandidate } from '../api/queries';
import type { CandidateRecord, ImportDetail } from '../api/types';
import { Button, Mono, TextAreaField, useToast } from '../components/ui';
import { t } from '../i18n';
import { RecordPath } from './recordPath';

interface ReviewRecordsProps {
  detail: ImportDetail;
  /** The records that nobody decided on the server yet. */
  records: CandidateRecord[];
  accepted: number[];
  onAccepted: (ids: number[]) => void;
}

/** One record at a time: correct it, then accept or reject it. */
export function ReviewRecords({ detail, records, accepted, onAccepted }: ReviewRecordsProps) {
  const left = records.filter((record) => !accepted.includes(record.id));
  const personal = Object.entries(detail.personal_data ?? {});
  const [last, setLast] = useState<CandidateRecord | null>(null);
  const update = useUpdateCandidate(detail.id);
  const toast = useToast();
  const record = left[0];
  const undo = () => {
    if (!last) return;
    if (accepted.includes(last.id)) onAccepted(accepted.filter((id) => id !== last.id));
    else update.mutate({ id: last.id, status: 'pending' }, { onError: (error) => toast(error.message, 'error') });
    setLast(null);
  };
  return (
    <>
      {personal.length > 0 && (
        <p role="alert" className="rounded-xl bg-amber-soft px-4 py-3 text-sm text-link">
          {t('These records seem to have personal data: {0}. Remove it before you accept them.', personal.map(([kind, count]) => `${t(kind)} (${count})`).join(', '))}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-ink-muted">
        <span role="status">{t('{0} accepted · {1} rejected · {2} left', accepted.length, detail.counts.rejected, detail.counts.pending - accepted.length)}</span>
        {last && (
          <Button size="sm" variant="ghost" busy={update.isPending} onClick={undo}>
            <Undo2 aria-hidden className="size-4" /> {t('Undo the last one')}
          </Button>
        )}
      </div>
      {record ? (
        <RecordForm
          key={record.id}
          record={record}
          importId={detail.id}
          onDone={(accept) => {
            setLast(record);
            if (accept) onAccepted([...accepted, record.id]);
          }}
        />
      ) : (
        <p className="text-sm text-ink-soft">{t('You have seen every record.')}</p>
      )}
    </>
  );
}

function RecordForm({ record, importId, onDone }: { record: CandidateRecord; importId: number; onDone: (accepted: boolean) => void }) {
  const update = useUpdateCandidate(importId);
  const toast = useToast();
  const before = Object.fromEntries(Object.entries(record.fields).map(([field, value]) => [field, RecordPath.text(value)]));
  const [texts, setTexts] = useState(before);
  const empty = Object.keys(texts).filter((field) => !texts[field].trim());
  const changed = Object.keys(texts).filter((field) => texts[field] !== before[field]);
  const fail = (error: Error) => toast(error.message, 'error');
  const accept = () => {
    if (changed.length === 0) return onDone(true);
    // What the user did not touch keeps its kind, for example a number.
    const fields = { ...record.fields, ...Object.fromEntries(changed.map((field) => [field, texts[field]])) };
    update.mutate({ id: record.id, fields }, { onSuccess: () => onDone(true), onError: fail });
  };
  return (
    <div className="eb-enter flex flex-col gap-4">
      <span className="text-xs text-ink-muted">
        {t('Record')} <Mono className="text-xs">{record.trace_id}</Mono>
      </span>
      {Object.keys(texts).map((field) => (
        <TextAreaField
          key={field}
          label={field}
          rows={Math.min(8, Math.max(2, Math.ceil(texts[field].length / 90)))}
          value={texts[field]}
          onChange={(event) => setTexts({ ...texts, [field]: event.target.value })}
          error={texts[field].trim() ? undefined : t('Fill it to accept the record.')}
        />
      ))}
      <div className="flex flex-wrap gap-3">
        <Button disabled={update.isPending} onClick={() => update.mutate({ id: record.id, status: 'rejected' }, { onSuccess: () => onDone(false), onError: fail })}>
          <X aria-hidden className="size-4" /> {t('Reject')}
        </Button>
        <Button variant="primary" disabled={empty.length > 0} busy={update.isPending} onClick={accept}>
          <Check aria-hidden className="size-4" /> {t('Accept and next')}
        </Button>
      </div>
    </div>
  );
}
