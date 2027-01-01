import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { usePrompts, useRecentGates } from '../api/queries';
import type { PromptRecord } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, EmptyState, ErrorState, Pager, SearchBox, Spinner, Table, Td, Th } from '../components/ui';
import { DataPath } from '../data/DataPath';
import { DataShell } from '../data/DataShell';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import type { HeadlineRate } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';
import { PromptResults } from '../prompts/PromptResults';
import { PromptUses } from '../prompts/PromptUses';

const PAGE = 20;
const GATES = 200;

/** Every prompt of the project: written here, on the page of an agent or in the Studio. */
export function PromptsPage() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const moved = DataPath.moved(pathname, params);
  return moved ? <Navigate to={moved} replace /> : <PromptList />;
}

function PromptList() {
  const prompts = usePrompts();
  const canWrite = useCanWrite('asset.write');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const wanted = search.trim().toLowerCase();
  const found = (prompts.data ?? []).filter((prompt) => [prompt.name, prompt.description, prompt.latest.system, prompt.latest.template].join(' ').toLowerCase().includes(wanted));
  const results = new PromptResults(useRecentGates(GATES).data ?? []);
  const start = AccuracyScale.start(found.map((prompt) => results.best(prompt.uses ?? [])?.rate));
  const add = canWrite && (
    <Link to="/prompts/new" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
      <Plus aria-hidden className="size-4" /> {t('New prompt')}
    </Link>
  );
  return (
    <DataShell title={t('Prompts')} actions={Boolean(prompts.data?.length) && add}>
      {prompts.error ? (
        <ErrorState error={prompts.error} />
      ) : !prompts.data ? (
        <Spinner />
      ) : prompts.data.length === 0 ? (
        <Card>
          <EmptyState title={t('No saved prompts yet.')}>
            {t('Write one here. The prompts that you write for an agent or in the Studio also come to this page.')}
            {add && <span className="mt-4 flex justify-center">{add}</span>}
          </EmptyState>
        </Card>
      ) : (
        <>
          <SearchBox
            label={t('Find a prompt or a word in it')}
            value={search}
            onChange={(value) => {
              setSearch(value);
              setOffset(0);
            }}
          />
          {found.length === 0 ? (
            <p className="text-sm text-ink-muted">{t('Nothing fits this search.')}</p>
          ) : (
            <Card className="overflow-hidden">
              <Table aria-label={t('Prompts')}>
                <thead>
                  <tr>
                    <Th className="pl-[18px]">{t('Name')}</Th>
                    <Th>{t('Newest')}</Th>
                    <Th>{t('Used in')}</Th>
                    <Th className="w-[22%]">{t('Best result')}</Th>
                    <Th>{t('Written by')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {found.slice(offset, offset + PAGE).map((prompt) => (
                    <PromptLine key={prompt.id} prompt={prompt} best={results.best(prompt.uses ?? [])?.rate} start={start} />
                  ))}
                </tbody>
              </Table>
            </Card>
          )}
          <Pager offset={offset} limit={PAGE} total={found.length} onChange={setOffset} />
        </>
      )}
    </DataShell>
  );
}

function PromptLine({ prompt, best, start }: { prompt: PromptRecord; best: HeadlineRate | undefined; start: number }) {
  const navigate = useNavigate();
  const { latest } = prompt;
  return (
    <tr className="cursor-pointer transition-colors hover:bg-raised/40" onClick={(event) => !(event.target as HTMLElement).closest('a') && navigate(`/prompts/${prompt.id}`)}>
      <Td className="py-3 pl-[18px]">
        <Link to={`/prompts/${prompt.id}`} className="text-sm font-semibold text-strong hover:underline">
          {prompt.name}
        </Link>
        <span className="block max-w-lg truncate text-xs text-ink-muted">{latest.system || latest.template}</span>
      </Td>
      <Td className="font-mono text-xs">@{latest.number}</Td>
      <Td>{prompt.uses?.length ? <PromptUses uses={prompt.uses} /> : <span className="text-ink-muted">{t('not used yet')}</span>}</Td>
      <Td className="pr-6">{best ? <Accuracy rate={best} start={start} none="" /> : <span className="text-ink-muted">{t('no gate yet')}</span>}</Td>
      <Td className="whitespace-nowrap text-ink-muted">
        {latest.created_by ?? t('unknown')}, {formatAgo(latest.created_at)}
      </Td>
    </tr>
  );
}
