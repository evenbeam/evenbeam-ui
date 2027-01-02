import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAddModel, useAddProvider, useRemoveModel, useUpstreamModels } from '../api/platform';
import type { ProviderReport, ProviderStatus } from '../api/types';
import { Button, ErrorState, Modal, Mono, SelectField, TextField, useToast, WindowFoot } from '../components/ui';
import { t } from '../i18n';

/** A provider with the API of OpenAI at another address. */
export function AddProviderWindow({ onDone, onClose }: { onDone: (name: string) => void; onClose: () => void }) {
  const add = useAddProvider();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate({ name: name.trim(), url: url.trim() }, { onSuccess: () => onDone(name.trim()) });
  };
  return (
    <Modal size="md" title={t('Add a provider')} note={t('A service with the API of OpenAI.')} onClose={onClose}>
      <form onSubmit={submit} aria-label={t('Add a provider')} className="flex flex-col gap-4">
        <TextField label={t('Name')} value={name} placeholder="mistral" onChange={(event) => setName(event.target.value.toLowerCase())} />
        <TextField label={t('Address of the API')} value={url} placeholder="https://api.example.com/v1" onChange={(event) => setUrl(event.target.value)} error={add.error?.message} />
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" busy={add.isPending} disabled={!name.trim() || !/^https?:\/\/\S+/.test(url.trim())}>
            {t('Add')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}

/** The models of a remote provider that the app offers. */
export function ProviderModels({ provider, report }: { provider: ProviderStatus; report: ProviderReport }) {
  const models = (report.models ?? []).filter((model) => model.provider === provider.name);
  const remove = useRemoveModel();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  return (
    <section aria-label={t('Models')} className="flex flex-col gap-2">
      <h3 className="text-[13px] text-ink-muted">{t('Models')}</h3>
      {models.length > 0 && (
        <ul className="overflow-hidden rounded-[10px] border border-line bg-canvas text-[13px]">
          {models.map((item) => (
            <li key={item.name} className="flex min-h-11 items-center gap-3 border-t border-line px-4 py-2 first:border-t-0">
              <span className="min-w-0 flex-1 truncate font-semibold text-strong">{item.name}</span>
              <Mono className="min-w-0 flex-1 truncate text-xs text-ink-muted">{item.model}</Mono>
              {item.added && (
                <Button size="sm" variant="ghost" busy={remove.isPending} aria-label={t('Remove {0}', item.name)} onClick={() => remove.mutate(item.name, { onError: (error) => toast(error.message, 'error') })}>
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!provider.key_set && !provider.added ? (
        <p className="text-xs text-ink-muted">{t('Save the key first, then choose the models.')}</p>
      ) : adding ? (
        <AddModel provider={provider.name} onDone={() => setAdding(false)} />
      ) : (
        <span>
          <Button size="sm" onClick={() => setAdding(true)}>
            {t('Add a model')}
          </Button>
        </span>
      )}
    </section>
  );
}

function AddModel({ provider, onDone }: { provider: string; onDone: () => void }) {
  const add = useAddModel();
  const toast = useToast();
  const offered = useUpstreamModels(provider);
  const [model, setModel] = useState('');
  const [name, setName] = useState('');
  const save = () =>
    add.mutate(
      { name: name.trim() || model, provider, model },
      {
        onSuccess: () => {
          toast(t('{0} is in the model lists now.', name.trim() || model), 'success');
          onDone();
        },
      },
    );
  return (
    <div role="group" aria-label={t('Add a model')} className="grid gap-3 rounded-[10px] border border-line p-3.5 sm:grid-cols-2">
      {offered.data?.length ? (
        <SelectField label={t('Model')} value={model} onChange={(event) => setModel(event.target.value)}>
          <option value="">{t('(choose)')}</option>
          {offered.data.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </SelectField>
      ) : (
        <TextField label={t('Model')} value={model} onChange={(event) => setModel(event.target.value)} hint={offered.isFetching ? t('Loading the models of the provider…') : undefined} error={offered.error?.message} />
      )}
      <TextField label={t('Name in Evenbeam (optional)')} value={name} placeholder={model} onChange={(event) => setName(event.target.value)} />
      {add.error && (
        <div className="sm:col-span-2">
          <ErrorState error={add.error} />
        </div>
      )}
      <span className="flex gap-2 sm:col-span-2">
        <Button size="sm" variant="primary" busy={add.isPending} disabled={!model.trim()} onClick={save}>
          {t('Add')}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          {t('Cancel')}
        </Button>
      </span>
    </div>
  );
}
