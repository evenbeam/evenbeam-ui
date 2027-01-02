import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useDescribe } from '../api/edits';
import { usePrompt, usePrompts, useSavePrompt } from '../api/queries';
import type { PromptDetail, PromptVersion } from '../api/types';
import { Button, Card, ErrorState, Modal, Spinner, TextAreaField, TextField, WindowFoot, useToast } from '../components/ui';
import { DataShell } from '../data/DataShell';
import { t } from '../i18n';
import { useKept } from '../lib/useKept';
import { useWriteProject } from '../projects/ProjectContext';
import { WritesTo } from '../projects/WritesTo';
import { PromptTry } from '../prompts/PromptTry';

/** A new prompt, or a new version of one: the text, and next to it a try (canvas: New prompt version). */
export function WritePromptPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const detail = usePrompt(id ? Number(id) : null);
  const prompt = detail.data;
  const from = prompt?.history.find((version) => version.number === Number(params.get('v'))) ?? prompt?.latest;
  const list = { to: '/prompts', label: t('Prompts') };
  const back = prompt ? [list, { to: `/prompts/${prompt.id}`, label: prompt.name }] : [list];
  return (
    <DataShell title={prompt ? t('New version of {0}', prompt.name) : t('New prompt')} back={back} here={prompt ? t('Version {0}', prompt.latest.number + 1) : t('New')} actions={<WritesTo />}>
      {detail.error ? <ErrorState error={detail.error} /> : id && !prompt ? <Spinner /> : <PromptForm key={prompt?.id ?? 'new'} prompt={prompt} from={from} back={back.at(-1)!.to} />}
    </DataShell>
  );
}

function PromptForm({ prompt, from, back }: { prompt?: PromptDetail; from?: PromptVersion; back: string }) {
  const toast = useToast();
  const navigate = useNavigate();
  const project = useWriteProject()?.slug ?? '';
  const prompts = usePrompts();
  const save = useSavePrompt();
  const describe = useDescribe();
  const [saving, setSaving] = useState(false);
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
  const ready = Boolean(template.trim()) && !same;
  return (
    <>
      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <Card className="flex flex-col gap-4 p-[18px]">
          <TextAreaField label={t('System prompt')} rows={12} value={system} onChange={(event) => change({ system: event.target.value })} />
          <TextAreaField label={t('Template')} rows={4} value={template} onChange={(event) => change({ template: event.target.value })} hint={t('{field} takes a field of each row.')} />
        </Card>
        <Card className="flex flex-col gap-4 p-[18px]">
          <h2 className="text-sm font-semibold text-strong">{t('Try it')}</h2>
          <PromptTry project={project} system={system} template={template} />
        </Card>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {same && <span className="text-[13px] text-ink-muted">{t('Nothing is changed yet.')}</span>}
        <Button variant="ghost" onClick={() => void navigate(back)}>
          {t('Cancel')}
        </Button>
        <Button variant="primary" disabled={!ready} onClick={() => setSaving(true)}>
          {prompt ? t('Save version {0}', prompt.latest.number + 1) : t('Save prompt')}
        </Button>
      </div>
      {saving && (
        <Modal title={prompt ? t('Save version {0}', prompt.latest.number + 1) : t('Save prompt')} note={prompt ? t('Version {0} stays as it is.', prompt.latest.number) : t('You find it under this name later.')} onClose={() => setSaving(false)}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void finish();
            }}
          >
            {prompt ? (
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
            )}
            {(save.error ?? describe.error) && <ErrorState error={save.error ?? describe.error} />}
            <WindowFoot onCancel={() => setSaving(false)}>
              <Button type="submit" variant="primary" busy={save.isPending || describe.isPending} disabled={!prompt && (!form.name.trim() || taken)}>
                {t('Save')}
              </Button>
            </WindowFoot>
          </form>
        </Modal>
      )}
    </>
  );
}
