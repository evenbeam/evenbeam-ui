import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useModels, useProjects } from '../api/queries';
import type { ModelTokens } from '../api/types';
import { Button, ErrorState, Modal, SelectField, TextField, useToast } from '../components/ui';
import { t } from '../i18n';
import { usePersonLimits, useSetModelLimit } from './api';

type Own = { kind: 'people' | 'projects'; name: string; tokens: string };

const number = (text: string) => (text.trim() ? Number(text) : null);
const rows = (kind: Own['kind'], limits?: Record<string, number>): Own[] => Object.entries(limits ?? {}).map(([name, tokens]) => ({ kind, name, tokens: String(tokens) }));

/** The daily tokens of one model. Without ``row`` the admin chooses the model first. */
export function ModelLimitWindow({ row, onDone }: { row?: ModelTokens; onDone: () => void }) {
  const models = useModels().data?.models ?? [];
  const limit = row?.limit;
  const [model, setModel] = useState(row?.model ?? '');
  const [each, setEach] = useState(limit?.tokens_per_person?.toString() ?? '');
  const [all, setAll] = useState(limit?.tokens_for_all?.toString() ?? '');
  const [instead, setInstead] = useState(limit?.instead ?? '');
  const [own, setOwn] = useState<Own[]>([...rows('people', limit?.people), ...rows('projects', limit?.projects)]);
  const save = useSetModelLimit();
  const toast = useToast();
  const of = (kind: Own['kind']) => Object.fromEntries(own.filter((item) => item.kind === kind && item.name && item.tokens.trim()).map((item) => [item.name, Number(item.tokens)]));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { model, tokens_per_person: number(each), tokens_for_all: number(all), instead: instead || null, people: of('people'), projects: of('projects') },
      {
        onSuccess: () => {
          toast(t('Limits saved.'), 'success');
          onDone();
        },
      },
    );
  };
  return (
    <Modal title={row ? t('Limit of {0}', row.model) : t('Limit of a model')} onClose={onDone}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {!row && (
          <SelectField label={t('Model')} value={model} onChange={(event) => setModel(event.target.value)} required>
            <option value="">{t('Choose a model')}</option>
            {models.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </SelectField>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={t('For each person, a day')} type="number" min={0} value={each} onChange={(event) => setEach(event.target.value)} hint={t('Empty: no limit.')} />
          <TextField label={t('For everybody together')} type="number" min={0} value={all} onChange={(event) => setAll(event.target.value)} hint={t('Empty: no limit.')} />
        </div>
        <OwnLimits own={own} onChange={setOwn} />
        <SelectField label={t('When it is used up')} value={instead} onChange={(event) => setInstead(event.target.value)} hint={t('A gate always stops: it measures the model that it names.')}>
          <option value="">{t('Stop until 00:00 UTC')}</option>
          {models
            .filter((name) => name !== model)
            .map((name) => (
              <option key={name} value={name}>
                {t('Trials go on with {0}', name)}
              </option>
            ))}
        </SelectField>
        {save.error && <ErrorState error={save.error} />}
        <div className="flex justify-end gap-3">
          <Button onClick={onDone}>{t('Cancel')}</Button>
          <Button type="submit" variant="primary" busy={save.isPending} disabled={!model}>
            {t('Save the limit')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Another number for some people, and limits of whole projects. */
function OwnLimits({ own, onChange }: { own: Own[]; onChange: (own: Own[]) => void }) {
  const people = usePersonLimits().data?.people.map((person) => person.username) ?? [];
  const projects = useProjects().data?.map((project) => project.slug) ?? [];
  const change = (at: number, part: Partial<Own>) => onChange(own.map((item, index) => (index === at ? { ...item, ...part } : item)));
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-1.5 text-[13px] text-ink-muted">{t('Another limit for')}</legend>
      {own.map((item, at) => (
        <div key={at} className="flex items-end gap-2.5">
          <div className="min-w-0 flex-1">
            <SelectField label={item.kind === 'people' ? t('Person') : t('Project')} value={item.name} onChange={(event) => change(at, { name: event.target.value })}>
              <option value="">{t('Choose')}</option>
              {[...new Set([...(item.kind === 'people' ? people : projects), ...(item.name ? [item.name] : [])])].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectField>
          </div>
          <div className="w-36">
            <TextField label={t('Tokens a day')} type="number" min={0} value={item.tokens} onChange={(event) => change(at, { tokens: event.target.value })} />
          </div>
          <Button variant="ghost" aria-label={t('Remove the limit of {0}', item.name || '…')} onClick={() => onChange(own.filter((_, index) => index !== at))}>
            <Trash2 aria-hidden className="size-4" />
          </Button>
        </div>
      ))}
      <div className="flex gap-2">
        <Button size="sm" onClick={() => onChange([...own, { kind: 'people', name: '', tokens: '' }])}>
          {t('Add a person')}
        </Button>
        <Button size="sm" onClick={() => onChange([...own, { kind: 'projects', name: '', tokens: '' }])}>
          {t('Add a project')}
        </Button>
      </div>
    </fieldset>
  );
}
