import { Eye, Pencil, Undo2, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useUpdateCandidate } from '../api/queries';
import type { ImportedRecord } from '../api/types';
import { Button, Td, useToast } from '../components/ui';
import { DataPath } from '../data/DataPath';
import { t } from '../i18n';
import { RecordState } from './RecordState';
import { RecordTexts } from './RecordTexts';

interface RecordRowProps {
  record: ImportedRecord;
  /** The place of the record in the list, from 1. */
  number: number;
  fields: string[];
  canWrite: boolean;
}

export function ClosedRecord({ record, number, fields, canWrite, onOpen }: RecordRowProps & { onOpen: () => void }) {
  const texts = RecordTexts.of(record.fields);
  const edits = canWrite && record.status !== 'accepted';
  return (
    <tr className="align-top transition-colors hover:bg-raised/30" onDoubleClick={onOpen}>
      <Td className="text-xs text-ink-muted">{number}</Td>
      {fields.map((field) => (
        <Td key={field} className="max-w-md">
          <span className="line-clamp-2 [overflow-wrap:anywhere]">{texts[field] || <span className="text-ink-muted">{t('empty')}</span>}</span>
        </Td>
      ))}
      <Td>
        <RecordState record={record} />
      </Td>
      <Td className="text-right">
        <Button size="sm" variant="ghost" className="px-1.5" aria-label={edits ? t('Edit the record {0}', number) : t('Open the record {0}', number)} onClick={onOpen}>
          {edits ? <Pencil aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
        </Button>
      </Td>
    </tr>
  );
}

/** A record open in its row: whole texts, and the decision (canvas: Edit a record). */
export function OpenRecord({ record, number, fields, canWrite, onClose, onNext }: RecordRowProps & { onClose: () => void; onNext?: () => void }) {
  const update = useUpdateCandidate(record.import_id);
  const toast = useToast();
  const [texts, setTexts] = useState(() => RecordTexts.of(record.fields));
  const changed = RecordTexts.changed(record.fields, texts);
  const fail = (error: Error) => toast(error.message, 'error');
  const edits = canWrite && record.status !== 'accepted';
  const rejected = record.status === 'rejected';
  const done = onNext ?? onClose;
  const save = () => update.mutate({ id: record.id, fields: changed! }, { onSuccess: () => (toast(t('Record saved.'), 'success'), done()), onError: fail });
  const decide = () => update.mutate({ id: record.id, status: rejected ? 'pending' : 'rejected', ...(changed && { fields: changed }) }, { onSuccess: done, onError: fail });
  return (
    <tr className="bg-raised/60 align-top" onKeyDown={(event) => event.key === 'Escape' && onClose()}>
      <Td className="pt-4 text-xs text-ink-muted">{number}</Td>
      {fields.map((field, index) => (
        <Td key={field} className="min-w-44 py-3">
          {edits ? (
            <textarea
              aria-label={t('{0} of record {1}', field, number)}
              autoFocus={index === 0}
              rows={RecordTexts.rows(texts[field] ?? '')}
              value={texts[field] ?? ''}
              onChange={(event) => setTexts({ ...texts, [field]: event.target.value })}
              className="w-full rounded-lg border border-primary-500 bg-canvas px-2.5 py-2 text-[13px] text-ink focus:outline-none"
            />
          ) : (
            <span className="[overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{texts[field] || t('empty')}</span>
          )}
          {index === 0 && <span className="mt-1.5 block font-mono text-xs break-all text-ink-muted">{record.trace_id}</span>}
        </Td>
      ))}
      <Td className="py-3">
        <RecordState record={record} />
        {canWrite && record.place && (
          <Link to={DataPath.asset('dataset', record.place.dataset_id, record.place.number)} className="mt-2 block text-xs text-link hover:underline">
            {t('Edit it in {0}', record.place.name)}
          </Link>
        )}
      </Td>
      <Td className="py-3">
        <span className="flex flex-wrap justify-end gap-1.5">
          {edits && (
            <>
              <Button size="sm" disabled={update.isPending} onClick={decide}>
                {rejected ? <Undo2 aria-hidden className="size-3.5" /> : <X aria-hidden className="size-3.5" />} {rejected ? t('Back to the review') : t('Reject')}
              </Button>
              <Button size="sm" variant="primary" disabled={changed === null} busy={update.isPending} onClick={save}>
                {t('Save')}
              </Button>
            </>
          )}
          <Button size="sm" variant="ghost" onClick={onClose}>
            {t('Close')}
          </Button>
        </span>
      </Td>
    </tr>
  );
}
