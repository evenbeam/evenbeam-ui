import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Workflow } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api } from '../api/client';
import { keys, useAsset, useAssets, usePrompt, usePrompts } from '../api/queries';
import type { Agent, AgentType, Project, PromptVersion, VersionSpec } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, CardHeader, Modal, SelectField, StepForm, type FormStep, TextAreaField, TextField, useToast } from '../components/ui';
import { ModelSelect } from '../labs/ModelSelect';
import { AssetOptions } from '../data/AssetOptions';
import { PromptOptions } from '../prompts/PromptOptions';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { useKept } from '../lib/useKept';

interface TypeChoice {
  value: AgentType;
  label: string;
  what: string;
}

const TYPES: TypeChoice[] = [
  { value: 'chat', label: t('Answers questions'), what: t('The gate compares each answer with the expected one. Suite: chat.') },
  { value: 'extraction', label: t('Takes fields out of a text'), what: t('The gate checks the JSON and each field. Suite: extraction.') },
  { value: 'rag', label: t('Answers from documents'), what: t('It searches your documents first. Suite: rag.') },
  { value: 'code', label: t('Reviews code'), what: t('The gate counts the real problems that it finds. Suite: code.') },
];

/** Registers an agent in a project where the user may: the selected project first. */
export function RegisterAgent({ projects, onClose }: { projects: Project[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const toast = useToast();
  const [at, setAt] = useState(0);
  const [project, setProject] = useState(projects[0]?.slug ?? '');
  const [slug, setSlug] = useState('');
  const [type, setType] = useState<AgentType>('chat');
  const [description, setDescription] = useState('');
  const create = useMutation({
    mutationFn: async () => (await api.POST('/api/v1/agents', { params: { query: { project } }, body: { slug, type, description, on_call: '' } })).data!,
    onSuccess: (agent) => {
      toast(t('Agent {0}/{1} registered. Next: add a version.', agent.project, agent.slug), 'success');
      void queryClient.invalidateQueries({ queryKey: keys.agents });
      // The Try page sends its model and instructions along for the first version.
      const draft = new URLSearchParams([...params].filter(([key]) => key !== 'new'));
      navigate(`/agents/${agent.project}/${agent.slug}${params.has('model') ? `?${draft}` : ''}`);
    },
  });
  const steps: FormStep[] = [
    {
      title: t('What does it do?'),
      why: t('This decides what its gate checks. You cannot change it later.'),
      ready: true,
      content: (
        <div role="radiogroup" aria-label={t('Type')} className="grid gap-3 sm:grid-cols-2">
          {TYPES.map((item) => (
            <label key={item.value} className={cn('flex cursor-pointer gap-3 rounded-xl border bg-well p-4', type === item.value ? 'border-primary-500' : 'border-line hover:border-line-strong')}>
              <input type="radio" name="type" value={item.value} checked={type === item.value} onChange={() => setType(item.value)} className="mt-1 accent-[#f59e0b]" />
              <span className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-strong">{item.label}</span>
                <span className="text-xs text-ink-muted">{item.what}</span>
              </span>
            </label>
          ))}
        </div>
      ),
    },
    {
      title: t('Name it'),
      why: params.has('model') ? t('Its first version starts with the model {0}.', params.get('model')) : t('Apps and gates find the agent by this name.'),
      ready: Boolean(project && slug.trim()),
      content: (
        <>
          <TextField
            label={t('Agent name')}
            required
            pattern="[a-z0-9][a-z0-9\-]*"
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            hint={t('Lowercase letters, digits and dashes, for example return-bot.')}
          />
          {projects.length > 1 && (
            <SelectField label={t('Project')} value={project} onChange={(event) => setProject(event.target.value)}>
              {projects.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </SelectField>
          )}
          <TextField label={t('Description (optional)')} value={description} onChange={(event) => setDescription(event.target.value)} />
        </>
      ),
    },
  ];
  return (
    <Modal wide title={t('New agent')} onClose={onClose}>
      <StepForm label={t('New agent')} steps={steps} at={at} onStep={setAt} onCancel={onClose} finish={t('Register')} onFinish={() => create.mutate()} busy={create.isPending} error={create.error} />
    </Modal>
  );
}

/** The parts of a spec that a run gives; see the version-spec draft of a run. */
export type SpecDraft = Partial<Omit<VersionSpec, 'prompt'>> & { prompt?: Partial<VersionSpec['prompt']> };

/**
 * Adds a version: a model and a prompt, and for a RAG agent its retrieval
 * settings and corpus. The same spec gives the same version. ``draft`` fills
 * the form, e.g. from a run.
 */
export function NewVersion({ agent, draft, onCreated, onCancel }: { agent: Agent; draft?: SpecDraft; onCreated: (number: number) => void; onCancel?: () => void }) {
  const [at, setAt] = useState(0);
  const queryClient = useQueryClient();
  const toast = useToast();
  // A half-written version stays when the user looks at another page.
  const [form, change, forget] = useKept(draft ? null : `version.${agent.project}/${agent.slug}`, {
    model: draft?.model ?? '',
    name: draft?.prompt?.name ?? agent.slug,
    label: '',
    system: draft?.prompt?.system ?? '',
    template: draft?.prompt?.template ?? (agent.type === 'rag' ? '{context}\n\n{question}' : '{question}'),
    chunkSize: String(draft?.rag?.chunk_size ?? 300),
    chunkOverlap: String(draft?.rag?.chunk_overlap ?? 30),
    topK: String(draft?.rag?.top_k ?? 2),
    corpusRef: draft?.corpus_ref ?? '',
    judge: draft?.judge ?? '',
    maxTokens: draft?.params?.max_tokens ? String(draft.params.max_tokens) : '',
    temperature: String(draft?.params?.temperature ?? 0),
  });
  const { model, name, label, system, template, chunkSize, chunkOverlap, topK, corpusRef, judge, maxTokens, temperature } = form;
  const setModel = (value: string) => change({ model: value });
  const setName = (value: string) => change({ name: value });
  const setLabel = (value: string) => change({ label: value });
  const setSystem = (value: string) => change({ system: value });
  const setTemplate = (value: string) => change({ template: value });
  const setChunkSize = (value: string) => change({ chunkSize: value });
  const setChunkOverlap = (value: string) => change({ chunkOverlap: value });
  const setTopK = (value: string) => change({ topK: value });
  const setCorpusRef = (value: string) => change({ corpusRef: value });
  const setJudge = (value: string) => change({ judge: value });
  const params: Record<string, unknown> = { ...draft?.params, temperature: Number(temperature) };
  if (maxTokens) params.max_tokens = Number(maxTokens);
  else delete params.max_tokens;
  // The newest version when the form opened: a newer one is work of somebody else.
  const [known, setKnown] = useState(agent.latest ?? 0);
  const [savedId, setSavedId] = useState<number | null>(null);
  // The saved prompt version that filled the fields; kept as prompt_ref while the text is the same.
  const [savedVersion, setSavedVersion] = useState<PromptVersion | null>(null);
  const showRag = agent.type === 'rag' || Boolean(draft?.rag);
  // A version may refer only to prompts and corpora of the agent's project.
  const saved = usePrompts(agent.project);
  const savedDetail = usePrompt(savedId);
  const fillFrom = (version: PromptVersion, promptName: string) => {
    change({ name: promptName, system: version.system, template: version.template });
    setSavedVersion(version);
  };
  const pickPrompt = (value: string) => {
    const prompt = saved.data?.find((item) => String(item.id) === value);
    setSavedId(prompt ? prompt.id : null);
    if (prompt) fillFrom(prompt.latest, prompt.name);
    else setSavedVersion(null);
  };
  const pickVersion = (value: string) => {
    const version = savedDetail.data?.history.find((item) => String(item.number) === value);
    if (version && savedDetail.data) fillFrom(version, savedDetail.data.name);
  };
  const promptRef = savedVersion && savedVersion.system === system && savedVersion.template === template ? savedVersion.id : null;
  const create = useMutation({
    mutationFn: async () =>
      (
        await api.POST('/api/v1/agents/{agent}/versions', {
          params: { path: { agent: agent.slug }, query: { project: agent.project } },
          body: {
            model,
            // Without a number the server gives the next one.
            prompt: promptRef ? { name, version: String(savedVersion!.number), system, template } : ({ name, system, template } as VersionSpec['prompt']),
            label,
            known_version: known,
            params,
            tools: [],
            prompt_ref: promptRef,
            // Without documents nothing is searched, so the settings mean nothing.
            rag: showRag && corpusRef ? { chunk_size: Number(chunkSize), chunk_overlap: Number(chunkOverlap), top_k: Number(topK), embedder: 'chroma-default' } : null,
            corpus_ref: showRag && corpusRef ? corpusRef : null,
            judge: judge || null,
          },
        })
      ).data!,
    onSuccess: (version) => {
      toast(version.created ? t('{0} created.', version.ref) : t('Same spec as {0}: no new version.', version.ref), 'success');
      void queryClient.invalidateQueries({ queryKey: keys.versions(agent.project, agent.slug) });
      void queryClient.invalidateQueries({ queryKey: keys.fleet });
      forget();
      setKnown(Math.max(known, version.number));
      void queryClient.invalidateQueries({ queryKey: keys.agents });
      onCreated(version.number);
    },
  });
  if (draft?.steps?.length) {
    return (
      <Card>
        <CardHeader
          title={t('New version')}
          note={t('This agent has {0} steps.', draft.steps.length + 1)}
          actions={
            <Link to={`/studio/flow?agent=${agent.project}/${agent.slug}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.primary)}>
              <Workflow aria-hidden className="size-4" /> {t('Change it in the Studio')}
            </Link>
          }
        />
      </Card>
    );
  }
  const steps: FormStep[] = [
    {
      title: t('Model'),
      why: t('Who answers, and how freely.'),
      ready: Boolean(model),
      content: (
        <>
          <ModelSelect value={model} onChange={setModel} empty={t('choose a model')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t('Temperature')} type="number" min={0} max={2} step="0.1" value={temperature} onChange={(event) => change({ temperature: event.target.value })} hint={t('0: the same answer each time, as far as the model can.')} />
            <TextField label={t('Longest answer in tokens')} type="number" min={1} max={32768} value={maxTokens} onChange={(event) => change({ maxTokens: event.target.value })} hint={t('Empty: 512. A longer answer is cut.')} />
          </div>
        </>
      ),
    },
    {
      title: t('Prompt'),
      why: t('Write it here or start from a saved one. It is kept on the page Prompts.'),
      ready: Boolean(template.trim() && name.trim()),
      content: (
        <>
          {Boolean(saved.data?.length) && (
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField search label={t('Saved prompt')} value={savedId ?? ''} onChange={(event) => pickPrompt(event.target.value)}>
                <option value="">{t('(write the prompt here)')}</option>
                <PromptOptions prompts={saved.data ?? []} />
              </SelectField>
              {savedDetail.data && (
                <SelectField label={t('Saved version')} value={savedVersion?.number ?? ''} onChange={(event) => pickVersion(event.target.value)}>
                  {savedDetail.data.history.map((version) => (
                    <option key={version.number} value={version.number}>
                      v{version.number}
                      {version.note ? ` · ${version.note}` : ''}
                    </option>
                  ))}
                </SelectField>
              )}
            </div>
          )}
          <TextAreaField label={t('System prompt')} rows={5} value={system} onChange={(event) => setSystem(event.target.value)} />
          <TextAreaField
            label={t('Template')}
            rows={4}
            value={template}
            onChange={(event) => setTemplate(event.target.value)}
            hint={showRag ? t('{context} takes the pieces that the search finds, {question} the question.') : t('Placeholders take the dataset fields of the suite, e.g. {question} for the chat suite.')}
          />
          <TextField label={t('Prompt name')} required value={name} onChange={(event) => setName(event.target.value)} />
        </>
      ),
    },
    ...(showRag
      ? [
          {
            title: t('Documents'),
            why: t('What the agent searches before it answers.'),
            ready: Number(chunkOverlap) < Number(chunkSize),
            content: (
              <>
                <CorpusRefSelect project={agent.project} value={corpusRef} onChange={setCorpusRef} />
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextField label={t('Chunk size')} type="number" min={1} value={chunkSize} onChange={(event) => setChunkSize(event.target.value)} />
                  <TextField label={t('Chunk overlap')} type="number" min={0} value={chunkOverlap} onChange={(event) => setChunkOverlap(event.target.value)} />
                  <TextField label={t('Top k')} type="number" min={1} value={topK} onChange={(event) => setTopK(event.target.value)} hint={t('The RAG lab uses 2.')} />
                </div>
              </>
            ),
          },
        ]
      : []),
    {
      title: t('Save'),
      why: t('The number comes by itself. The versions before stay as they are.'),
      ready: true,
      content: (
        <>
          <TextField label={t('Name of this version (optional)')} maxLength={100} value={label} onChange={(event) => setLabel(event.target.value)} hint={t('For example: short answers.')} />
          <ModelSelect value={judge} onChange={setJudge} label={t('Judge model (optional)')} empty={t('no judge')} />
        </>
      ),
    },
  ];
  return <StepForm label={t('New version')} steps={steps} at={at} onStep={setAt} onCancel={onCancel} finish={t('Create version')} onFinish={() => create.mutate()} busy={create.isPending} error={create.error} />;
}

/** A corpus version of the agent's project, by its sha256. */
function CorpusRefSelect({ project, value, onChange }: { project: string; value: string; onChange: (sha: string) => void }) {
  const corpora = useAssets('corpus', project);
  const [id, setId] = useState<number | null>(null);
  const detail = useAsset(id);
  if (!corpora.data?.length) {
    return <p className="text-xs text-ink-muted">{t('No corpus uploaded. Add one on the page Documents to use it here.')}</p>;
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField search label={t('Corpus')} value={id ?? ''} onChange={(event) => setId(event.target.value ? Number(event.target.value) : null)}>
        <option value="">{value ? t('sha {0}', value.slice(0, 12)) : t('None')}</option>
        <AssetOptions assets={corpora.data} />
      </SelectField>
      {detail.data && (
        <SelectField label={t('Corpus version')} value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{t('Choose…')}</option>
          {detail.data.history.map((version) => (
            <option key={version.number} value={version.sha256}>
              v{version.number} · {version.media_type} · {version.sha256.slice(0, 8)}
            </option>
          ))}
        </SelectField>
      )}
    </div>
  );
}
