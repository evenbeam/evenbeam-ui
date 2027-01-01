import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useDescribe } from '../api/edits';
import { usePrompt } from '../api/queries';
import type { PromptDetail, PromptVersion } from '../api/types';
import { ArchiveButton } from '../archive/ArchiveButton';
import { DiffText } from '../components/DiffText';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, EmptyState, ErrorState, Eyebrow, SelectField, Spinner, Table, Tabs, Td, Th, type TabItem } from '../components/ui';
import { DataShell } from '../data/DataShell';
import { DetailsForm } from '../data/DetailsForm';
import { t } from '../i18n';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';
import { PromptSource } from '../prompts/PromptSource';
import { PromptUseLink, PromptUses } from '../prompts/PromptUses';

type Tab = 'text' | 'versions' | 'compare' | 'settings';

/** One prompt: its text, its versions and the agents that use each one. */
export function PromptPage() {
  const id = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const detail = usePrompt(id);
  const canWrite = useCanWrite('asset.write');
  const back = { to: '/prompts', label: t('Prompts') };
  const prompt = detail.data;
  if (!prompt) {
    return (
      <DataShell title={t('Prompt')} back={back}>
        {detail.error ? <ErrorState error={detail.error} /> : <Spinner />}
      </DataShell>
    );
  }
  const version = prompt.history.find((item) => item.number === Number(params.get('v'))) ?? prompt.latest;
  const tabs: TabItem<Tab>[] = [
    { value: 'text', label: t('Text') },
    { value: 'versions', label: t('Versions'), count: prompt.history.length },
    ...(prompt.history.length > 1 ? [{ value: 'compare' as const, label: t('Compare') }] : []),
    { value: 'settings', label: t('Settings') },
  ];
  const tab = tabs.find((item) => item.value === params.get('tab'))?.value ?? 'text';
  const go = (change: { tab: Tab; v?: number }) => {
    const next = new URLSearchParams(params);
    next.set('tab', change.tab);
    if (change.v) next.set('v', String(change.v));
    setParams(next, { replace: true });
  };
  return (
    <DataShell
      title={prompt.name}
      back={back}
      line={[t('Version {0}', version.number), version.note, `${version.created_by ?? t('unknown')}, ${formatDate(version.created_at)}`].filter(Boolean).join(' · ')}
      actions={
        canWrite && (
          <Link to={`/prompts/${prompt.id}/new?v=${version.number}`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
            <Plus aria-hidden className="size-4" /> {t('New version')}
          </Link>
        )
      }
    >
      {prompt.description && <p className="-mt-2 max-w-3xl text-sm text-ink-soft">{prompt.description}</p>}
      <Card className="flex flex-col gap-4 p-5">
        <Tabs pills label={t('Sections')} items={tabs} value={tab} onChange={(value) => go({ tab: value })} />
        <div key={tab} role="tabpanel" aria-label={tabs.find((item) => item.value === tab)?.label} className="eb-enter flex flex-col gap-4">
          {tab === 'text' && <PromptText version={version} />}
          {tab === 'versions' && <PromptVersions prompt={prompt} shown={version.number} onShow={(v) => go({ v, tab: 'text' })} />}
          {tab === 'compare' && <PromptCompare prompt={prompt} />}
          {tab === 'settings' && <PromptSettings prompt={prompt} disabled={!canWrite} />}
        </div>
      </Card>
    </DataShell>
  );
}

function PromptText({ version }: { version: PromptVersion }) {
  return (
    <>
      <PromptSource system={version.system} template={version.template} />
      <div className="flex flex-col gap-2">
        <Eyebrow>{t('Used in')}</Eyebrow>
        <div className="flex flex-wrap gap-2">{version.uses?.length ? version.uses.map((use) => <PromptUseLink key={use.ref} use={use} />) : <span className="text-sm text-ink-muted">{t('No agent uses this version.')}</span>}</div>
      </div>
    </>
  );
}

function PromptVersions({ prompt, shown, onShow }: { prompt: PromptDetail; shown: number; onShow: (number: number) => void }) {
  return (
    <Table aria-label={t('Versions')}>
      <thead>
        <tr>
          <Th>{t('Version')}</Th>
          <Th>{t('What changed')}</Th>
          <Th>{t('Agent version and its gate')}</Th>
          <Th>{t('By')}</Th>
        </tr>
      </thead>
      <tbody>
        {[...prompt.history]
          .sort((a, b) => b.number - a.number)
          .map((version) => (
            <tr key={version.number} className={cn(version.number === shown && 'bg-amber-soft/45')}>
              <Td>
                <button type="button" onClick={() => onShow(version.number)} className="cursor-pointer py-1 font-mono font-semibold text-strong hover:underline">
                  @{version.number}
                </button>
              </Td>
              <Td className="max-w-sm">{version.note || '–'}</Td>
              <Td>{version.uses?.length ? <PromptUses uses={version.uses} /> : <span className="text-ink-muted">{t('not used yet')}</span>}</Td>
              <Td>
                {version.created_by ?? t('unknown')} · {formatDate(version.created_at)}
              </Td>
            </tr>
          ))}
      </tbody>
    </Table>
  );
}

/** Two versions side by side, with the words that differ marked. */
function PromptCompare({ prompt }: { prompt: PromptDetail }) {
  const numbers = prompt.history.map((version) => version.number).sort((a, b) => a - b);
  const [first, setFirst] = useState(numbers.at(-2)!);
  const [second, setSecond] = useState(numbers.at(-1)!);
  const find = (number: number) => prompt.history.find((version) => version.number === number)!;
  const a = find(first);
  const b = find(second);
  const choices = numbers.map((number) => (
    <option key={number} value={number}>
      {t('Version {0}', number)}
    </option>
  ));
  const sides = [
    { side: 'a' as const, label: t('First version'), number: first, choose: setFirst, mine: a, other: b },
    { side: 'b' as const, label: t('Second version'), number: second, choose: setSecond, mine: b, other: a },
  ];
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {sides.map(({ side, label, number, choose, mine, other }) => (
          <section key={side} aria-label={t('Version {0}', number)} className="flex min-w-0 flex-col gap-3">
            <SelectField label={label} value={number} onChange={(event) => choose(Number(event.target.value))}>
              {choices}
            </SelectField>
            <PromptUses uses={mine.uses ?? []} />
            <div className="flex flex-col gap-2 rounded-xl bg-well p-4">
              <Eyebrow>{t('System')}</Eyebrow>
              <DiffText side={side} text={mine.system} other={other.system} />
              <Eyebrow>{t('Template')}</Eyebrow>
              <DiffText side={side} text={mine.template} other={other.template} />
            </div>
          </section>
        ))}
      </div>
      {first === second && <EmptyState title={t('Choose two different versions.')} />}
    </>
  );
}

function PromptSettings({ prompt, disabled }: { prompt: PromptDetail; disabled: boolean }) {
  const navigate = useNavigate();
  const describe = useDescribe();
  const key = String(prompt.id);
  return (
    <DetailsForm key={prompt.description} name={prompt.name} description={prompt.description} disabled={disabled} onDescribe={(description) => describe.mutateAsync({ kind: 'prompt', key, description })}>
      <ArchiveButton thing={{ kind: 'prompt', key }} name={prompt.name} onDone={() => void navigate('/prompts')} />
    </DetailsForm>
  );
}
