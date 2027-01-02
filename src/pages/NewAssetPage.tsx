import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { OwnQuestions } from '../agent/OwnQuestions';
import { useAddAssetFile, useAgents, useAsset, useCreateAsset, useGateSettings, useSaveGateSettings } from '../api/queries';
import type { AssetKind, FieldRule, FileCheck } from '../api/types';
import { useAccess } from '../auth/session';
import { ErrorState, FileField, SelectField, Spinner, StepForm, TextAreaField, TextField, useToast, type FormStep } from '../components/ui';
import { useCheckFile } from '../data/api';
import { CheckFields } from '../data/CheckFields';
import { DataPath } from '../data/DataPath';
import { DataShell } from '../data/DataShell';
import { FileRepairs } from '../data/FileRepairs';
import { RowsTable } from '../data/RowsTable';
import { t } from '../i18n';
import { useSelectedProject, useWriteProject } from '../projects/ProjectContext';
import { WritesTo } from '../projects/WritesTo';

const ACCEPT: Record<AssetKind, string> = { dataset: '.jsonl,.csv', corpus: '.pdf,.docx,.txt' };
const PREVIEW = 5;

/** A new dataset or document, or a new version of one: choose the file, check what we read, name it. */
export function NewAssetPage({ kind }: { kind: AssetKind }) {
  const { id } = useParams();
  const detail = useAsset(id ? Number(id) : null);
  const asset = detail.data;
  const dataset = kind === 'dataset';
  const list = { to: DataPath.list(kind), label: dataset ? t('Datasets') : t('Documents') };
  const back = asset ? [list, { to: DataPath.asset(kind, asset.id), label: asset.name }] : [list];
  return (
    <DataShell title={asset ? t('New version of {0}', asset.name) : dataset ? t('New dataset') : t('New document')} back={back} here={asset ? t('Version {0}', (asset.latest?.number ?? 0) + 1) : t('New')} actions={<WritesTo />}>
      {detail.error ? <ErrorState error={detail.error} /> : id && !asset ? <Spinner /> : <AssetSteps kind={kind} version={asset && { id: asset.id, name: asset.name, next: (asset.latest?.number ?? 0) + 1 }} back={back.at(-1)!.to} />}
    </DataShell>
  );
}

interface AssetStepsProps {
  kind: AssetKind;
  /** The dataset or document that gets a new version. */
  version?: { id: number; name: string; next: number };
  back: string;
}

function AssetSteps({ kind, version, back }: AssetStepsProps) {
  const dataset = kind === 'dataset';
  const toast = useToast();
  const navigate = useNavigate();
  const access = useAccess();
  const project = useWriteProject()?.slug ?? '';
  const selected = useSelectedProject();
  // The page of an agent opened the form: its questions go to that agent.
  const [forProject, forAgent] = (useSearchParams()[0].get('for') ?? '').split('/');
  const fixed = forAgent && forProject === (selected ?? project) ? forAgent : null;
  const agents = (useAgents().data ?? []).filter((agent) => agent.project === project && access?.canIn('agent.update', agent.team ?? null, agent.project));
  const [at, setAt] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [chosen, setChosen] = useState('');
  const [note, setNote] = useState('');
  const agent = fixed ?? chosen;
  const settings = useGateSettings(project, agent, dataset && Boolean(agent));
  const needs = settings.data?.required_fields ?? [];
  const check = useCheckFile();
  const create = useCreateAsset();
  const add = useAddAssetFile();
  const use = useSaveGateSettings(project, agent);
  const [read, setRead] = useState<FileCheck>();
  // What the user said about the columns; null: as the server found them.
  const [ownRules, setOwnRules] = useState<FieldRule[] | null>(null);
  const [repairs, setRepairs] = useState(() => new FileRepairs());
  const rules = ownRules ?? read?.report?.fields.map((field) => field.rule) ?? [];
  const withFields = dataset && !version && Boolean(read?.report);
  const recheck = (next: FieldRule[]) => {
    setOwnRules(next);
    check.mutate({ kind, file: file!, fields: fixed ? needs : [], rules: next }, { onSuccess: setRead });
  };
  const missing = needs.filter((field) => read && !read.fields?.includes(field));

  const next = () => {
    if (at !== 0) return setAt(at + 1);
    // The name of the file is a good first name.
    if (!name && file) setName(AssetName.of(file.name));
    setOwnRules(null);
    setRepairs(new FileRepairs());
    check.mutate({ kind, file: file!, fields: fixed ? needs : [] }, {
        onSuccess: (answer) => {
          setRead(answer);
          setAt(1);
        },
      },
    );
  };
  const finish = async () => {
    try {
      if (version) {
        const saved = await add.mutateAsync({ id: version.id, file: file!, note });
        toast(saved.created ? t('Version {0} saved.', saved.number) : t('Same content as version {0}: no new version.', saved.number), 'success');
        void navigate(DataPath.asset(kind, version.id, saved.number));
        return;
      }
      const asset = await create.mutateAsync({ kind, name, description, file: file!, fields: agent ? needs : [], ...(withFields && { rules, repairs: repairs.toSend(rules) }) });
      if (dataset && agent && settings.data) {
        await use.mutateAsync({ ...settings.data.settings, dataset: asset.name, dataset_version_id: null });
        toast(t('The gates of {0} ask {1} now.', agent, asset.name), 'success');
        void navigate(`/agents/${project}/${agent}`);
        return;
      }
      toast(t('{0} is saved.', asset.name), 'success');
      void navigate(DataPath.asset(kind, asset.id));
    } catch {
      // The mutation keeps the error for the form.
    }
  };

  const steps: FormStep[] = [
    {
      title: t('Choose the file'),
      why: dataset ? t('One question in each row, with the answer that you expect.') : t('The agent searches the text of this file.'),
      ready: file !== null && (!fixed || settings.isSuccess),
      content: (
        <>
          <FileField
            label={t('File')}
            accept={ACCEPT[kind]}
            file={file}
            onFile={(chosenFile) => {
              setFile(chosenFile);
              setRead(undefined);
              check.reset();
            }}
            hint={dataset ? t('CSV with the field names in the first line, or JSONL. UTF-8, at most 10 MB.') : t('PDF, Word (.docx) or plain text, at most 10 MB.')}
          />
          {fixed && needs.length > 0 && <p className="text-sm text-ink-soft">{t('The questions are for {0}. Each row needs {1}.', fixed, needs.join(', '))}</p>}
        </>
      ),
    },
    {
      title: withFields || (dataset && !version && !read) ? t('Check the fields') : dataset ? t('Check the rows') : t('Check the text'),
      why: withFields ? t('{0}, {1} rows. We found the kinds, change what is wrong.', file?.name ?? '', read?.rows ?? 0) : dataset ? t('This is how we read your file. Go back if a column looks wrong.') : t('This is the text that the agent will search.'),
      ready: read !== undefined && !check.isPending && (!withFields || repairs.complete(read, rules)),
      content: read && (withFields ? <CheckFields read={read} rules={rules} repairs={repairs} busy={check.isPending} onRules={recheck} onRepairs={setRepairs} /> : dataset ? <ReadRows read={read} /> : <ReadText read={read} />),
    },
    version
      ? {
          title: t('Save'),
          why: t('Version {0} stays as it is.', version.next - 1),
          ready: true,
          content: <TextField label={t('What changed and why')} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />,
        }
      : {
          title: t('Name it'),
          why: dataset ? t('You find it under this name, and agents use it by this name.') : t('Agents find the document by this name.'),
          ready: Boolean(name.trim()) && missing.length === 0 && (!agent || !dataset || settings.isSuccess),
          content: (
            <>
              <TextField
                label={t('Name')}
                required
                maxLength={100}
                pattern="[a-z0-9][a-z0-9._\-]*"
                value={name}
                onChange={(event) => setName(event.target.value)}
                hint={t('Lowercase letters, digits, dots, dashes and underscores.')}
              />
              <TextAreaField label={t('Description (optional)')} rows={2} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} />
              {dataset && fixed && <p className="text-sm text-ink-soft">{t('{0} takes these questions, and you go back to its page.', fixed)}</p>}
              {dataset && !fixed && agents.length > 0 && (
                <SelectField search label={t('Use in agent (optional)')} value={chosen} onChange={(event) => setChosen(event.target.value)} error={missing.length ? t('{0} also needs the fields {1}. The file does not have them.', chosen, missing.join(', ')) : undefined}>
                  <option value="">{t('Not now')}</option>
                  {agents.map((item) => (
                    <option key={item.slug} value={item.slug} data-line={[item.type, item.description].filter(Boolean).join(' · ')}>
                      {item.slug}
                    </option>
                  ))}
                </SelectField>
              )}
            </>
          ),
        },
  ];
  return (
    <StepForm
      label={dataset ? t('New dataset') : t('New document')}
      steps={steps}
      at={at}
      onStep={setAt}
      onNext={next}
      onCancel={() => void navigate(back)}
      finish={version ? t('Save version {0}', version.next) : dataset ? t('Create dataset') : t('Create document')}
      onFinish={() => void finish()}
      busy={check.isPending || create.isPending || add.isPending || use.isPending}
      error={at <= 1 ? (check.error ?? settings.error) : (create.error ?? add.error ?? use.error)}
    />
  );
}

/** "İade Soruları.csv" becomes "iade-sorulari". */
class AssetName {
  static of(filename: string): string {
    return filename
      .replace(/\.[^.]+$/, '')
      .replaceAll('ı', 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^[^a-z0-9]+|-+$/g, '')
      .slice(0, 100);
  }
}

function ReadRows({ read }: { read: FileCheck }) {
  const rows = read.rows ?? 0;
  const needed = OwnQuestions.neededBy(read.fields);
  return (
    <>
      <p role="status" className="rounded-xl bg-pass-bg px-4 py-3 text-sm text-pass">
        {t('{0} rows read. Fields: {1}.', rows, read.fields?.join(', ') ?? '')}
      </p>
      {rows < needed && <p className="text-sm text-warn">{t('A gate usually needs {0} rows or more. You can add the other {1} later.', needed, needed - rows)}</p>}
      <RowsTable label={t('Preview')} rows={(read.sample ?? []).slice(0, PREVIEW)} />
    </>
  );
}

function ReadText({ read }: { read: FileCheck }) {
  if (read.text === null || read.text === undefined) return <p className="text-sm text-warn">{t('The file is good, but its text cannot be shown now: the RAG lab does not answer.')}</p>;
  if (!read.text.trim()) return <p className="text-sm text-warn">{t('The document has no text that can be read. A scanned page is a picture, and the search finds nothing in it.')}</p>;
  return (
    <>
      <p role="status" className="rounded-xl bg-pass-bg px-4 py-3 text-sm text-pass">
        {t('{0} characters read.', read.characters ?? 0)}
      </p>
      <div className="max-h-96 overflow-y-auto rounded-xl bg-well p-5 text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{read.text}</div>
    </>
  );
}
