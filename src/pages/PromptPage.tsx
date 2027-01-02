import { Plus, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useDescribe } from '../api/edits';
import { usePrompt, useRecentGates } from '../api/queries';
import type { PromptDetail } from '../api/types';
import { ArchiveButton } from '../archive/ArchiveButton';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, ErrorState, Modal, Pager, Spinner, StageBadge, Table, Td, Th } from '../components/ui';
import { DataShell } from '../data/DataShell';
import { DetailsForm } from '../data/DetailsForm';
import { t } from '../i18n';
import { formatAgo, formatPercent } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';
import { PromptBody } from '../prompts/PromptBody';
import { PromptResults } from '../prompts/PromptResults';

const GATES = 200;
const PAGE = 8;

/** One saved prompt: a version and its changes, and next to it what each version reached (canvas: Prompt). */
export function PromptPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const canWrite = useCanWrite('asset.write');
  const detail = usePrompt(Number(id));
  const [settings, setSettings] = useState(false);
  const back = { to: '/prompts', label: t('Prompts') };
  const prompt = detail.data;
  if (!prompt) return <DataShell title={t('Prompt')} back={back}>{detail.error ? <ErrorState error={detail.error} /> : <Spinner />}</DataShell>;
  const version = prompt.history.find((item) => item.number === Number(params.get('v'))) ?? prompt.latest;
  const history = [...prompt.history].sort((a, b) => b.number - a.number);
  return (
    <DataShell
      title={prompt.name}
      back={back}
      line={prompt.description || undefined}
      actions={
        canWrite && (
          <>
            <Button variant="ghost" onClick={() => setSettings(true)}>
              <Settings2 aria-hidden className="size-4" /> {t('Settings')}
            </Button>
            <Link to={`/prompts/${prompt.id}/new?v=${version.number}`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
              <Plus aria-hidden className="size-4" /> {t('New version')}
            </Link>
          </>
        )
      }
    >
      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <PromptBody key={version.number} version={version} others={history.filter((item) => item.number !== version.number)} />
        <PromptVersions prompt={prompt} history={history} shown={version.number} onShow={(number) => setParams({ v: String(number) }, { replace: true })} />
      </div>
      {settings && <PromptSettings prompt={prompt} onClose={() => setSettings(false)} />}
    </DataShell>
  );
}

interface PromptVersionsProps {
  prompt: PromptDetail;
  history: PromptDetail['history'];
  shown: number;
  onShow: (number: number) => void;
}

function PromptVersions({ prompt, history, shown, onShow }: PromptVersionsProps) {
  const results = new PromptResults(useRecentGates(GATES).data ?? []);
  const [offset, setOffset] = useState(0);
  const tested = history.find((item) => item.number === shown)?.uses?.flatMap((use) => {
    const rate = results.of(use.ref);
    const model = results.modelOf(use.ref);
    return rate && model ? [{ model, rate: rate.rate.proportion }] : [];
  });
  const [first, second] = tested ?? [];
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Versions')} />
      <Table aria-label={t('Versions')}>
        <thead>
          <tr>
            <Th className="pl-[18px]">{t('Version')}</Th>
            <Th>{t('Used in')}</Th>
            <Th>{t('Accuracy')}</Th>
          </tr>
        </thead>
        <tbody>
          {history.slice(offset, offset + PAGE).map((item) => (
            <tr key={item.number} className={cn('cursor-pointer align-top transition-colors', item.number === shown ? 'bg-raised/60' : 'hover:bg-raised/30')} onClick={(event) => !(event.target as HTMLElement).closest('a') && onShow(item.number)}>
              <Td className="py-3 pl-[18px]">
                <button type="button" aria-pressed={item.number === shown} className="cursor-pointer text-sm font-semibold text-strong hover:underline">
                  v{item.number}
                </button>
                <span className="block text-xs text-ink-muted">{[item.created_by ?? t('unknown'), formatAgo(item.created_at)].join(', ')}</span>
                {item.note && <span className="mt-0.5 block max-w-56 text-xs text-ink-soft">{item.note}</span>}
              </Td>
              <Td className="py-3" colSpan={2}>
                {item.uses?.length ? (
                  <ul className="flex flex-col gap-1.5">
                    {item.uses.map((use) => {
                      const rate = results.of(use.ref);
                      const good = rate?.check?.verdict === 'PASS';
                      return (
                        <li key={use.ref} className="flex items-center justify-between gap-3">
                          <span className="flex min-w-0 flex-wrap items-center gap-2">
                            <Link to={`/agents/${use.ref.replace('@v', '?v=')}`} className="font-mono text-xs text-ink hover:text-link">
                              {use.ref.split('/')[1]}
                            </Link>
                            {(use.stage === 'production' || use.stage === 'candidate') && <StageBadge stage={use.stage} />}
                          </span>
                          <span className={rate ? (good ? 'text-done' : 'text-fail') : 'text-ink-muted'}>{rate ? formatPercent(rate.rate.proportion, 0) : '–'}</span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <span className="text-ink-muted">{t('not used yet')}</span>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {first && second && first.model !== second.model && (
        <p className="border-t border-line px-[18px] py-3.5 text-[13px] text-ink-muted">{t('The same prompt gives {0} with {1} and {2} with {3}.', formatPercent(first.rate, 0), first.model, formatPercent(second.rate, 0), second.model)}</p>
      )}
      <div className="px-[18px] empty:hidden [&>nav]:py-2.5">
        <Pager offset={offset} limit={PAGE} total={prompt.history.length} onChange={setOffset} />
      </div>
    </Card>
  );
}

function PromptSettings({ prompt, onClose }: { prompt: PromptDetail; onClose: () => void }) {
  const navigate = useNavigate();
  const describe = useDescribe();
  const key = String(prompt.id);
  return (
    <Modal title={t('Settings of {0}', prompt.name)} onClose={onClose}>
      <DetailsForm key={prompt.description} name={prompt.name} description={prompt.description} disabled={false} onDescribe={(description) => describe.mutateAsync({ kind: 'prompt', key, description })}>
        <ArchiveButton thing={{ kind: 'prompt', key }} name={prompt.name} onDone={() => void navigate('/prompts')} />
      </DetailsForm>
    </Modal>
  );
}
