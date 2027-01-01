import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api/client';
import { keys, useAgents, useVersions } from '../api/queries';
import type { AgentType, ModelStep, Project, Version } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, ErrorState, PageHeader, SelectField, Spinner, TextField, useToast } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { useSaveFlowVersion } from './api';
import { FlowDraft } from './FlowDraft';

interface SaveVersionProps {
  project: Project;
  flow: FlowDraft;
  /** The agent that the flow comes from. */
  agent?: string;
  name: string;
  /** Gets the agent and the address of its version. */
  onDone: (agent: string, version: string) => void;
  onCancel: () => void;
}

const NEW = '+new';

/** The flow as it is now becomes a version that does not change any more. */
export function SaveVersion({ project, flow, agent, name, onDone, onCancel }: SaveVersionProps) {
  const agents = useAgents();
  const access = useAccess();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  // A code agent has the review lab in place of a flow.
  const own = (agents.data ?? []).filter((item) => item.project === project.slug && item.type !== 'code');
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = picked ?? own.find((item) => item.slug === agent)?.slug ?? (own[0]?.slug || NEW);
  const [slug, setSlug] = useState(/^[a-z0-9][a-z0-9-]*$/.test(name) ? name : '');
  const [note, setNote] = useState('');
  const versions = useVersions(project.slug, chosen === NEW ? '' : chosen);
  const latest = chosen === NEW ? undefined : [...(versions.data ?? [])].sort((a, b) => b.number - a.number)[0];
  const next = (latest?.number ?? 0) + 1;
  const saveVersion = useSaveFlowVersion();
  const save = useMutation({
    mutationFn: async () => {
      const target = chosen === NEW ? await register() : chosen;
      return { target, version: await saveVersion.mutateAsync({ project: project.slug, agent: target, flow, before: latest?.spec, label: note.trim(), known: latest?.number ?? 0 }) };
    },
    onSuccess: ({ target, version }) => {
      toast(version.created ? t('{0} created.', version.ref) : t('Same spec as {0}: no new version.', version.ref), 'success');
      onDone(target, version.ref);
      navigate(`/agents/${project.slug}/${target}?v=${version.number}`);
    },
  });
  const register = async (): Promise<string> => {
    // The gate of the type fits the flow: documents or not.
    const type: AgentType = flow.steps.some((step) => step.kind === 'search') ? 'rag' : 'chat';
    await api.POST('/api/v1/agents', { params: { query: { project: project.slug } }, body: { slug, type, description: '', on_call: '' } });
    await queryClient.invalidateQueries({ queryKey: keys.agents });
    // A second try, after an error of the version, finds the agent.
    setPicked(slug);
    return slug;
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  const canRegister = access?.canIn('agent.create', project.team ?? null, project.slug) ?? false;
  if (agents.isPending) return <Spinner />;
  return (
    <>
      <PageHeader crumb={`${project.slug} / ${t('Workflows')} / ${name}`} title={t('Save as a version')} description={t('The flow is locked as it is now and becomes the new version of the agent.')} />
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('Where')} note={latest && t('{0}, latest version v{1}', chosen, latest.number)} />
          <form onSubmit={submit} className="flex flex-col gap-4 border-t border-line p-[18px]">
            <SelectField search label={t('Agent')} value={chosen} onChange={(event) => setPicked(event.target.value)}>
              {own.map((item) => (
                <option key={item.slug} value={item.slug} data-line={item.description}>
                  {item.slug}
                </option>
              ))}
              {canRegister && <option value={NEW}>{t('New agent')}</option>}
            </SelectField>
            {chosen === NEW && <TextField label={t('Agent slug')} required pattern="[a-z0-9][a-z0-9\-]*" value={slug} onChange={(event) => setSlug(event.target.value)} hint={t('Small letters, digits and -')} />}
            <TextField label={t('Note (optional)')} maxLength={100} value={note} onChange={(event) => setNote(event.target.value)} />
            {save.error && <ErrorState error={save.error} />}
            <div className="flex gap-2.5">
              <Button type="submit" variant="primary" busy={save.isPending} disabled={chosen !== NEW && versions.isPending}>
                {t('Save as v{0}', next)}
              </Button>
              <Button onClick={onCancel}>{t('Cancel')}</Button>
            </div>
          </form>
        </Card>
        {latest && <Changes flow={flow} latest={latest} next={next} />}
      </div>
      <Card>
        <CardHeader title={t('After you save')} />
        <Row name={t('Live does not change')}>{latest ? t('v{0} starts in development. The live version keeps answering.', next) : t('v1 starts in development. It goes live only after a gate passes.')}</Row>
        <Row name={t('The flow is locked')}>{t('A later change in the Studio does not touch v{0}. It becomes v{1}.', next, next + 1)}</Row>
        <Row name={t('Next step')}>{t('The page of the agent opens. There you run the gate for v{0}.', next)}</Row>
      </Card>
    </>
  );
}

function Changes({ flow, latest, next }: { flow: FlowDraft; latest: Version; next: number }) {
  const before = FlowDraft.ofSpec(latest.spec);
  const names = (draft: FlowDraft) => draft.steps.map((step) => step.name);
  const documents = (draft: FlowDraft) => draft.steps.flatMap((step) => (step.kind === 'search' ? step.corpus_ref : [])).join(', ') || t('none');
  const changed = flow.steps.filter((step) => {
    const old = before.steps.find((item) => item.name === step.name);
    return old && JSON.stringify(old) !== JSON.stringify(step);
  });
  const say = (old: string, now: string) => (old === now ? t('the same, {0}', now) : `${old} → ${now}`);
  return (
    <Card>
      <CardHeader title={t('What changed since v{0}', latest.number)} />
      <Row name={`v${latest.number}`}>
        <Path names={names(before)} marked={names(before).filter((name) => !names(flow).includes(name))} gone />
      </Row>
      <Row name={`v${next}`}>
        <Path names={names(flow)} marked={names(flow).filter((name) => !names(before).includes(name))} />
      </Row>
      <Row name={t('Documents')}>{say(documents(before), documents(flow))}</Row>
      <Row name={t('Model of the answer')}>{say((before.last as ModelStep).model, (flow.last as ModelStep).model)}</Row>
      {changed.length > 0 && <Row name={t('Other settings')}>{t('changed in {0}', changed.map((step) => step.name).join(', '))}</Row>}
    </Card>
  );
}

function Path({ names, marked, gone = false }: { names: string[]; marked: string[]; gone?: boolean }) {
  return (
    <>
      {t('question')}
      {names.map((name) => (
        <span key={name}>
          {' → '}
          <span className={cn(marked.includes(name) && (gone ? 'text-ink-muted line-through' : 'font-semibold text-link'))}>{name}</span>
        </span>
      ))}
    </>
  );
}

function Row({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-1 border-t border-line px-[18px] py-3 text-sm sm:grid-cols-[11rem_1fr]">
      <span className="text-ink-muted">{name}</span>
      <span className="min-w-0 break-words text-ink">{children}</span>
    </div>
  );
}
