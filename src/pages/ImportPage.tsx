import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAcceptCandidates, useAssets, useCandidates, useImport, useMapImport, useUploadTraces } from '../api/queries';
import type { CandidateRecord, ImportDetail, TraceFormat } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, ErrorState, FileField, SelectField, Spinner, StepForm, TextField, useToast, type FormStep } from '../components/ui';
import { DataPath } from '../data/DataPath';
import { DataShell } from '../data/DataShell';
import { AssetOptions } from '../data/AssetOptions';
import { t } from '../i18n';
import { KeptReview } from '../imports/KeptReview';
import { MatchFields, type FieldMatch } from '../imports/MatchFields';
import { ReviewRecords } from '../imports/ReviewRecords';
import { cn } from '../lib/utils';
import { WritesTo } from '../projects/WritesTo';

const FORMATS: { value: TraceFormat; label: string; note: string }[] = [
  { value: 'langfuse', label: 'Langfuse', note: t('JSON or JSONL') },
  { value: 'otel', label: 'OpenTelemetry', note: 'OTLP JSON' },
  { value: 'jsonl', label: 'JSONL', note: t('one record per line') },
];
const NEW = 'new';
const TITLES = [t('Choose the file'), t('Match the fields'), t('Review'), t('Add to a dataset')];
const later = (title: string): FormStep => ({ title, ready: false, content: null });
const BACK = { to: '/imports', label: t('From production') };

/** Step 1 of an import. The upload gives the import its own address, so the review can go on another day. */
export function NewImportPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const upload = useUploadTraces();
  const [format, setFormat] = useState<TraceFormat>('langfuse');
  const [file, setFile] = useState<File | null>(null);
  const send = () =>
    upload.mutate(
      { format, file: file! },
      {
        onSuccess: (detail) => {
          toast(t('{0} records read, {1} skipped.', detail.records, detail.skipped), 'success');
          void navigate(`/imports/${detail.id}/review`, { replace: true });
        },
      },
    );
  const steps: FormStep[] = [
    {
      title: TITLES[0],
      why: t('We read the file only and connect to nothing.'),
      ready: file !== null,
      content: (
        <>
          <fieldset className="grid gap-2.5 sm:grid-cols-3">
            <legend className="sr-only">{t('Format')}</legend>
            {FORMATS.map((item) => (
              <label key={item.value} className={cn('flex cursor-pointer items-start gap-3 rounded-xl border bg-well px-3.5 py-3', format === item.value ? 'border-primary-500' : 'border-line hover:border-line-strong')}>
                <input type="radio" name="format" aria-label={item.label} className="mt-0.5 size-4 accent-[var(--color-primary-600)]" checked={format === item.value} onChange={() => setFormat(item.value)} />
                <span>
                  <span className="block text-sm text-strong">{item.label}</span>
                  <span className="block text-xs text-ink-muted">{item.note}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <FileField label={t('File')} accept=".json,.jsonl" file={file} onFile={setFile} hint={t('UTF-8, at most 10 MB and 20,000 records.')} />
        </>
      ),
    },
    ...TITLES.slice(1).map(later),
  ];
  return (
    <DataShell title={t('New import')} back={BACK} here={t('New')} actions={<WritesTo />}>
      <StepForm label={t('New import')} steps={steps} at={0} onStep={() => undefined} onNext={send} onCancel={() => void navigate(BACK.to)} finish="" onFinish={() => undefined} busy={upload.isPending} error={upload.error} />
    </DataShell>
  );
}

/** Steps 2 to 4 of an import: match the fields, review the records, add them to a dataset. */
export function ImportPage() {
  const id = Number(useParams().id);
  const detail = useImport(id);
  const candidates = useCandidates(id, 'pending');
  const error = detail.error ?? candidates.error;
  return (
    <DataShell title={detail.data?.filename ?? t('Import')} back={BACK} line={detail.data && t('{0} records read, {1} skipped.', detail.data.records, detail.data.skipped)}
      actions={
        <>
          {detail.data?.mapping && (
            <Link to={`/imports/${id}`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
              {t('All records')}
            </Link>
          )}
          <WritesTo />
        </>
      }
    >
      {error ? <ErrorState error={error} /> : detail.data && candidates.data ? <ImportSteps key={id} detail={detail.data} candidates={candidates.data} /> : <Spinner />}
    </DataShell>
  );
}

function ImportSteps({ detail, candidates }: { detail: ImportDetail; candidates: CandidateRecord[] }) {
  const navigate = useNavigate();
  const toast = useToast();
  const map = useMapImport(detail.id);
  const accept = useAcceptCandidates(detail.id);
  const datasets = (useAssets('dataset').data ?? []).filter((item) => item.project === detail.project);
  const [at, setAt] = useState(detail.mapping ? 2 : 1);
  const [matches, setMatches] = useState<FieldMatch[]>(() => {
    const known = Object.entries(detail.mapping?.fields ?? {}).map(([target, path]) => ({ target, path }));
    return known.length ? known : [{ target: 'question', path: '' }, { target: 'expected', path: '' }];
  });
  const [kept, setKept] = useState(() => KeptReview.read(detail.id));
  const [target, setTarget] = useState('');
  const [name, setName] = useState('from-production');
  const [note, setNote] = useState(() => t('From {0}', detail.filename));
  // Another person can have added or rejected a record since.
  const accepted = kept.filter((id) => candidates.some((record) => record.id === id));
  const keep = (ids: number[]) => {
    KeptReview.write(detail.id, ids);
    setKept(ids);
  };
  const dataset = datasets.find((item) => String(item.id) === (target || String(datasets[0]?.id ?? NEW)));
  const fields = Object.fromEntries(matches.map((match) => [match.target.trim(), match.path]));
  const same = JSON.stringify(fields) === JSON.stringify(detail.mapping?.fields ?? {});
  const next = () => {
    if (at !== 1 || same) return setAt(at + 1);
    map.mutate(fields, {
      onSuccess: (result) => {
        keep([]);
        if (result.duplicates) toast(t('{0} records were in the list already.', result.duplicates), 'success');
        setAt(2);
      },
    });
  };
  const add = () =>
    accept.mutate(
      { candidate_ids: accepted, dataset_id: dataset?.id ?? null, new_dataset_name: dataset ? null : name.trim(), suite: null, note },
      {
        onSuccess: (result) => {
          keep([]);
          toast(t('{0} rows added: version {1} of the dataset.', result.accepted, result.number), 'success');
          void navigate(DataPath.asset('dataset', result.asset_id, result.number));
        },
      },
    );
  const names = matches.map((match) => match.target.trim());
  const steps: FormStep[] = [
    later(TITLES[0]),
    {
      title: TITLES[1],
      why: t('Say where each field of the dataset comes from.'),
      ready: matches.length > 0 && matches.every((match) => match.target.trim() && match.path) && new Set(names).size === names.length,
      content: (
        <>
          <MatchFields detail={detail} matches={matches} onChange={setMatches} />
          {detail.mapping && !same && <p className="text-sm text-warn">{t('The review starts again with the new fields. Rows that are in a dataset stay there.')}</p>}
          {detail.skipped_records.length > 0 && (
            <details className="text-sm text-ink-soft">
              <summary className="cursor-pointer text-ink-muted">{t('Skipped records ({0})', detail.skipped)}</summary>
              <ul className="mt-2 space-y-1">
                {detail.skipped_records.map((skip) => (
                  <li key={skip.position}>
                    {t('Record')} {skip.position}: {skip.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      ),
    },
    {
      title: TITLES[2],
      why: t('One record at a time. Correct the answer when the agent was wrong.'),
      ready: accepted.length > 0,
      content: <ReviewRecords detail={detail} records={candidates} accepted={accepted} onAccepted={keep} />,
    },
    {
      title: TITLES[3],
      why: t('The accepted rows become a new version. The old version stays.'),
      ready: accepted.length > 0 && (dataset !== undefined || Boolean(name.trim())),
      content: (
        <>
          <SelectField search label={t('Dataset')} value={dataset ? String(dataset.id) : NEW} onChange={(event) => setTarget(event.target.value)}>
            <AssetOptions assets={datasets} />
            <option value={NEW}>{t('A new dataset')}</option>
          </SelectField>
          {!dataset && <TextField label={t('Dataset name')} required pattern="[a-z0-9][a-z0-9._\-]*" value={name} onChange={(event) => setName(event.target.value)} hint={t('Lowercase letters, digits, dots, dashes and underscores.')} />}
          <TextField label={t('What changed and why')} value={note} onChange={(event) => setNote(event.target.value)} />
          <p role="status" className="rounded-xl bg-pass-bg px-4 py-3 text-sm text-pass">
            {dataset
              ? t('{0} rows will be added: version {1} with {2} rows.', accepted.length, (dataset.latest?.number ?? 0) + 1, (dataset.latest?.rows ?? 0) + accepted.length)
              : t('{0} rows will be added: version 1 of a new dataset.', accepted.length)}
          </p>
        </>
      ),
    },
  ];
  return (
    <StepForm
      label={t('Import')}
      steps={steps}
      at={at}
      first={1}
      onStep={setAt}
      onNext={next}
      onCancel={() => void navigate(BACK.to)}
      finish={t('Add {0} rows', accepted.length)}
      onFinish={add}
      busy={map.isPending || accept.isPending}
      error={at === 1 ? map.error : at === 3 ? accept.error : null}
    />
  );
}
