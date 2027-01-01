import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useDescribe } from '../api/edits';
import { usePrompt, usePrompts, useSavePrompt } from '../api/queries';
import type { PromptDetail, PromptVersion } from '../api/types';
import { ErrorState, Spinner, StepForm, TextAreaField, TextField, useToast, type FormStep } from '../components/ui';
import { DataShell } from '../data/DataShell';
import { t } from '../i18n';
import { useKept } from '../lib/useKept';
import { useWriteProject } from '../projects/ProjectContext';
import { WritesTo } from '../projects/WritesTo';
import { PromptTry } from '../prompts/PromptTry';

/** A new prompt, or a new version of one: write, try, save. */
export function WritePromptPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const detail = usePrompt(id ? Number(id) : null);
  const prompt = detail.data;
  const from = prompt?.history.find((version) => version.number === Number(params.get('v'))) ?? prompt?.latest;
  const back = prompt ? { to: `/prompts/${prompt.id}`, label: prompt.name } : { to: '/prompts', label: t('Prompts') };
  return (
    <DataShell title={prompt ? t('New version of {0}', prompt.name) : t('New prompt')} back={back} actions={<WritesTo />}>
      {detail.error ? <ErrorState error={detail.error} /> : id && !prompt ? <Spinner /> : <PromptSteps key={prompt?.id ?? 'new'} prompt={prompt} from={from} back={back.to} />}
    </DataShell>
  );
}

function PromptSteps({ prompt, from, back }: { prompt?: PromptDetail; from?: PromptVersion; back: string }) {
  const toast = useToast();
  const navigate = useNavigate();
  const project = useWriteProject()?.slug ?? '';
  const prompts = usePrompts();
  const save = useSavePrompt();
  const describe = useDescribe();
  const [at, setAt] = useState(0);
  // A half-written prompt stays when the user looks at another page.
  const [form, change, forget] = useKept(`prompt.${project}/${prompt ? `${prompt.name}@${from?.number}` : ''}`, {
    system: from?.system ?? '',
    template: from?.template ?? '{question}',
    name: '',
    description: '',
    note: '',
  });
  // The newest version when the edit began: a newer one is work of somebody else.
  const [known] = useState(prompt?.latest.number);
  const taken = !prompt && prompts.data?.some((item) => item.name === form.name.trim());
  const { system, template } = form;
  const same = from !== undefined && from.system === system && from.template === template;
  const finish = async () => {
    try {
      const name = prompt?.name ?? form.name.trim();
      const version = await save.mutateAsync({ name, text: { system, template, note: form.note, known_version: known } });
      const saved = prompt ?? (await prompts.refetch()).data?.find((item) => item.name === name);
      if (!prompt && saved && form.description.trim()) await describe.mutateAsync({ kind: 'prompt', key: String(saved.id), description: form.description.trim() });
      toast(version.created ? t('{0} v{1} saved.', name, version.number) : t('Same text as v{0}: no new version.', version.number), 'success');
      forget();
      void navigate(saved ? `/prompts/${saved.id}` : '/prompts');
    } catch {
      // The mutation keeps the error for the form.
    }
  };
  const steps: FormStep[] = [
    {
      title: t('Write'),
      why: from ? t('You start from version {0}.', from.number) : t('The system prompt says who the model is. The template carries the question.'),
      ready: Boolean(template.trim()) && !same,
      content: (
        <>
          <TextAreaField label={t('System prompt')} rows={5} value={system} onChange={(event) => change({ system: event.target.value })} />
          <TextAreaField label={t('Template')} rows={6} value={template} onChange={(event) => change({ template: event.target.value })} hint={t('{field} takes a dataset field.')} />
        </>
      ),
    },
    {
      title: t('Try'),
      why: t('One question to one model. Nothing is saved yet, and you can go on without a try.'),
      ready: true,
      content: <PromptTry project={project} system={system} template={template} />,
    },
    {
      title: t('Save'),
      why: prompt ? t('Version {0} stays as it is.', prompt.latest.number) : t('You find it under this name later.'),
      ready: Boolean(prompt) || (Boolean(form.name.trim()) && !taken),
      content: prompt ? (
        <TextField label={t('What changed and why')} maxLength={2000} value={form.note} onChange={(event) => change({ note: event.target.value })} />
      ) : (
        <>
          <TextField
            label={t('Name')}
            required
            maxLength={100}
            value={form.name}
            onChange={(event) => change({ name: event.target.value })}
            hint={t('Lowercase letters, digits, dots, dashes and underscores.')}
            error={taken ? t('There is a prompt with this name. Open it to write a new version.') : undefined}
          />
          <TextField label={t('Description (optional)')} maxLength={2000} value={form.description} onChange={(event) => change({ description: event.target.value })} />
        </>
      ),
    },
  ];
  return (
    <StepForm
      label={prompt ? t('New version of {0}', prompt.name) : t('New prompt')}
      steps={steps}
      at={at}
      onStep={setAt}
      onCancel={() => void navigate(back)}
      finish={prompt ? t('Save version {0}', prompt.latest.number + 1) : t('Save prompt')}
      onFinish={() => void finish()}
      busy={save.isPending || describe.isPending}
      error={save.error ?? describe.error}
    />
  );
}
