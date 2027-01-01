import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { usePrompts } from '../api/queries';
import type { PromptRecord } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, EmptyState, ErrorState, Pager, SearchBox, Spinner, Table, Td, Th } from '../components/ui';
import { DataPath } from '../data/DataPath';
import { DataShell } from '../data/DataShell';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';
import { PromptUses } from '../prompts/PromptUses';

const PAGE = 20;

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
  const add = canWrite && (
    <Link to="/prompts/new" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
      <Plus aria-hidden className="size-4" /> {t('New prompt')}
    </Link>
  );
  return (
    <DataShell title={t('Prompts')} line={t('Every prompt of this project, wherever you wrote it.')} actions={Boolean(prompts.data?.length) && add}>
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
        <Card className="flex flex-col gap-4 p-5">
          <SearchBox
            label={t('Find a prompt or a word in it')}
            value={search}
            onChange={(value) => {
              setSearch(value);
              setOffset(0);
            }}
          />
          <Table aria-label={t('Prompts')}>
            <thead>
              <tr>
                <Th>{t('Name')}</Th>
                <Th>{t('Newest')}</Th>
                <Th>{t('Used in')}</Th>
                <Th>{t('Written by')}</Th>
              </tr>
            </thead>
            <tbody>
              {found.slice(offset, offset + PAGE).map((prompt) => (
                <PromptLine key={prompt.id} prompt={prompt} />
              ))}
            </tbody>
          </Table>
          {found.length === 0 && <p className="text-sm text-ink-muted">{t('Nothing fits this search.')}</p>}
          <Pager offset={offset} limit={PAGE} total={found.length} onChange={setOffset} />
        </Card>
      )}
    </DataShell>
  );
}

function PromptLine({ prompt }: { prompt: PromptRecord }) {
  const { latest } = prompt;
  return (
    <tr>
      <Td>
        <Link to={`/prompts/${prompt.id}`} className="block py-1 font-semibold text-strong hover:underline">
          {prompt.name}
          <span className="block max-w-lg truncate text-xs font-normal text-ink-muted">{latest.system || latest.template}</span>
        </Link>
      </Td>
      <Td className="font-mono text-xs">@{latest.number}</Td>
      <Td>{prompt.uses?.length ? <PromptUses uses={prompt.uses} /> : <span className="text-ink-muted">{t('not used yet')}</span>}</Td>
      <Td>
        {latest.created_by ?? t('unknown')} · {formatAgo(latest.created_at)}
      </Td>
    </tr>
  );
}
