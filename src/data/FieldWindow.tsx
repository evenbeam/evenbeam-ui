import { Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { FieldRule } from '../api/types';
import { Button, ErrorState, Modal, SelectField, TextField } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { useTryFields } from './api';
import { KindMark } from './DatasetFields';
import { FieldWords, KINDS, USES, type FieldUse } from './fields';

interface FieldWindowProps {
  id: number;
  rule: FieldRule;
  /** The other fields of the dataset: one name has one rule. */
  others: FieldRule[];
  busy: boolean;
  error: Error | null;
  onSave: (rule: FieldRule) => void;
  onRemove?: () => void;
  onClose: () => void;
}

const WAIT_MS = 400;

/** What one field holds. It counts the rows that fit before the user saves. */
export function FieldWindow({ id, rule, others, busy, error, onSave, onRemove, onClose }: FieldWindowProps) {
  const [draft, setDraft] = useState(rule);
  const isNew = rule.name === '';
  const taken = others.some((other) => other.name === draft.name);
  const values = draft.values ?? [];
  const complete = draft.name.trim() !== '' && !taken && (draft.kind !== 'choice' || values.length > 0);
  const set = (part: Partial<FieldRule>) => setDraft((old) => ({ ...old, ...part }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (complete) onSave(draft);
  };
  return (
    <Modal wide title={isNew ? t('Add a field') : t('Field {0}', rule.name)} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {isNew && <TextField label={t('Name')} required maxLength={200} value={draft.name} onChange={(event) => set({ name: event.target.value })} error={taken ? t('This field has a rule already.') : undefined} />}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13px] text-ink-muted">{t('What is in it?')}</legend>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {KINDS.map((kind) => (
              <label key={kind} className={cn('flex cursor-pointer items-start gap-2.5 rounded-xl border bg-well px-3 py-2.5 text-[13px]', draft.kind === kind ? 'border-primary-500' : 'border-line')}>
                <input type="radio" name="kind" className="mt-0.5 size-4 accent-[var(--color-primary-600)]" checked={draft.kind === kind} onChange={() => set({ kind })} />
                <span className="flex flex-col">
                  <KindMark kind={kind} />
                  <span className="text-xs text-ink-muted">{FieldWords.about(kind)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {draft.kind === 'choice' && <ValuesEditor values={values} onChange={(values) => set({ values })} />}
        {draft.kind === 'number' && (
          <div className="grid grid-cols-2 gap-4">
            <NumberField label={t('Lowest')} value={draft.minimum} onChange={(minimum) => set({ minimum })} />
            <NumberField label={t('Highest')} value={draft.maximum} onChange={(maximum) => set({ maximum })} />
          </div>
        )}
        {draft.kind === 'text' && <NumberField label={t('Longest text, in characters')} min={1} value={draft.max_length} onChange={(max_length) => set({ max_length })} />}
        <SelectField label={t('Used as')} value={draft.use} onChange={(event) => set({ use: event.target.value as FieldUse })}>
          {USES.map((use) => (
            <option key={use} value={use}>
              {FieldWords.use(use)}
            </option>
          ))}
        </SelectField>
        <div className="grid gap-2 sm:grid-cols-2">
          <Tick checked={draft.required} onChange={(required) => set({ required })} title={t('Every row needs it')} note={t('an empty value does not fit')} />
          <Tick checked={draft.unique} onChange={(unique) => set({ unique })} title={t('Each value one time')} note={t('two rows cannot have the same')} />
          {draft.kind === 'choice' && <Tick checked={draft.case_sensitive} onChange={(case_sensitive) => set({ case_sensitive })} title={t('Capital letters count')} note={t('Yes is not yes')} />}
        </div>
        {complete && <Fits id={id} rules={[...others, draft]} name={draft.name} />}
        {error && <ErrorState error={error} />}
        <div className="flex flex-wrap items-center gap-3">
          {onRemove && (
            <Button variant="ghost" onClick={onRemove}>
              <Trash2 aria-hidden className="size-4" /> {t('Remove the rule')}
            </Button>
          )}
          <span className="flex-1" />
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <Button type="submit" variant="primary" busy={busy} disabled={!complete}>
            {t('Save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Fits({ id, rules, name }: { id: number; rules: FieldRule[]; name: string }) {
  const [asked, setAsked] = useState(rules);
  const text = JSON.stringify(rules);
  useEffect(() => {
    const timer = setTimeout(() => setAsked(JSON.parse(text) as FieldRule[]), WAIT_MS);
    return () => clearTimeout(timer);
  }, [text]);
  const report = useTryFields(id, asked);
  const field = report.data?.fields.find((item) => item.rule.name === name);
  if (report.error) return <ErrorState error={report.error} />;
  if (!report.data || !field) return null;
  const all = field.fits === report.data.rows;
  const first = report.data.misfits.find((misfit) => misfit.field === name);
  return (
    <p role="status" className={cn('rounded-xl px-4 py-3 text-[13px]', all ? 'bg-pass-bg text-pass' : 'bg-fail-bg text-fail')}>
      {t('{0} of {1} rows fit.', field.fits, report.data.rows)} {first && t('Row {0}: {1}', first.row, first.problem)}
    </p>
  );
}

function ValuesEditor({ values, onChange }: { values: string[]; onChange: (values: string[]) => void }) {
  const [text, setText] = useState('');
  const add = () => {
    const value = text.trim();
    if (value && !values.includes(value)) onChange([...values, value]);
    setText('');
  };
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] text-ink-muted">{t('Allowed values')}</span>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {values.map((value) => (
            <li key={value} className="flex items-center rounded-lg border border-line-strong text-[13px]">
              <span className="max-w-60 truncate pl-3">{value}</span>
              <button type="button" aria-label={t('Remove {0}', value)} onClick={() => onChange(values.filter((item) => item !== value))} className="grid size-8 cursor-pointer place-items-center text-ink-muted hover:text-ink">
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <TextField
            label={t('New value')}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              // Enter adds the value and does not save the window.
              event.preventDefault();
              add();
            }}
          />
        </div>
        <Button onClick={add} disabled={!text.trim()}>
          {t('Add')}
        </Button>
      </div>
    </div>
  );
}

function NumberField({ label, value, min, onChange }: { label: string; value: number | null | undefined; min?: number; onChange: (value: number | null) => void }) {
  return <TextField label={label} type="number" step="any" min={min} value={value ?? ''} onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))} hint={t('Empty: no limit.')} />;
}

function Tick({ checked, onChange, title, note }: { checked: boolean; onChange: (checked: boolean) => void; title: ReactNode; note: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line px-3 py-2.5 text-[13px]">
      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-primary-600)]" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="flex flex-col">
        <span className="text-strong">{title}</span>
        <span className="text-xs text-ink-muted">{note}</span>
      </span>
    </label>
  );
}
