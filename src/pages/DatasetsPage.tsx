import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { OwnQuestions } from '../agent/OwnQuestions';
import { useAssets, useGateSettings } from '../api/queries';
import type { AssetKind, AssetRecord } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, EmptyState, ErrorState, Pager, SearchBox, Spinner, StateChip, Table, Td, Th } from '../components/ui';
import { DataPath } from '../data/DataPath';
import { DataShell } from '../data/DataShell';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';

const PAGE = 20;

/** The datasets of the project. */
export function DatasetsPage() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const moved = DataPath.moved(pathname, params);
  return moved ? <Navigate to={moved} replace /> : <AssetList kind="dataset" />;
}

/** The documents that the agents of the project search. */
export function DocumentsPage() {
  return <AssetList kind="corpus" />;
}

function AssetList({ kind }: { kind: AssetKind }) {
  const assets = useAssets(kind);
  const canWrite = useCanWrite('asset.write');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const dataset = kind === 'dataset';
  const wanted = search.trim().toLowerCase();
  const found = (assets.data ?? []).filter((asset) => `${asset.name} ${asset.description} ${asset.used_by?.join(' ') ?? ''}`.toLowerCase().includes(wanted));
  const add = canWrite && (
    <Link to={`${DataPath.list(kind)}/new`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
      <Plus aria-hidden className="size-4" /> {dataset ? t('New dataset') : t('New document')}
    </Link>
  );
  return (
    <DataShell
      title={dataset ? t('Datasets') : t('Documents')}
      line={dataset ? t('Questions with the answers you expect. A gate asks them.') : t('Texts that an agent searches before it answers.')}
      actions={Boolean(assets.data?.length) && add}
    >
      {assets.error ? (
        <ErrorState error={assets.error} />
      ) : !assets.data ? (
        <Spinner />
      ) : assets.data.length === 0 ? (
        <Card>
          <EmptyState title={dataset ? t('No datasets yet.') : t('No documents yet.')}>
            {dataset ? t('Write your questions in a CSV or JSONL file, one in each row, with the answer that you expect.') : t('Add a PDF, a Word file or a plain text. An agent can then answer from it.')}
            {add && <span className="mt-4 flex justify-center">{add}</span>}
          </EmptyState>
        </Card>
      ) : (
        <Card className="flex flex-col gap-4 p-5">
          <SearchBox
            label={dataset ? t('Find a dataset') : t('Find a document')}
            value={search}
            onChange={(value) => {
              setSearch(value);
              setOffset(0);
            }}
          />
          <Table aria-label={dataset ? t('Datasets') : t('Documents')}>
            <thead>
              <tr>
                <Th>{t('Name')}</Th>
                <Th>{dataset ? t('Rows') : t('Size')}</Th>
                <Th>{t('Newest')}</Th>
                <Th>{t('Used by')}</Th>
                <Th>{dataset ? t('Gate') : t('Changed')}</Th>
              </tr>
            </thead>
            <tbody>
              {found.slice(offset, offset + PAGE).map((asset) => (
                <tr key={asset.id}>
                  <Td>
                    <Link to={DataPath.asset(kind, asset.id)} className="block py-1 font-semibold text-strong hover:underline">
                      {asset.name}
                      {asset.description && <span className="block max-w-md truncate text-xs font-normal text-ink-muted">{asset.description}</span>}
                    </Link>
                  </Td>
                  <Td className="font-mono text-xs">{dataset ? (asset.latest?.rows ?? 0) : t('{0} KB', Math.ceil((asset.latest?.size_bytes ?? 0) / 1024))}</Td>
                  <Td className="font-mono text-xs">{asset.latest ? `@${asset.latest.number}` : '–'}</Td>
                  <Td>{asset.used_by?.join(', ') || <span className="text-ink-muted">{t('no agent')}</span>}</Td>
                  <Td>{dataset ? <GateReady asset={asset} /> : asset.latest && formatAgo(asset.latest.created_at)}</Td>
                </tr>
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

/** The agent says how many rows it needs, so without an agent the page takes the usual number. */
function GateReady({ asset }: { asset: AssetRecord }) {
  const rows = asset.latest?.rows ?? 0;
  const [project, agent] = (asset.used_by?.[0] ?? '/').split('/');
  const settings = useGateSettings(project, agent, Boolean(agent)).data;
  const used = settings && OwnQuestions.of(settings);
  if (used && !used.none) return <StateChip tone={used.few ? 'wait' : 'good'}>{used.few ? t('{0} MISSING', used.least - used.rows) : t('READY')}</StateChip>;
  const needed = OwnQuestions.neededBy(asset.latest?.fields);
  return <StateChip tone={rows < needed ? 'wait' : 'none'}>{rows < needed ? t('{0} ROWS MISSING', needed - rows) : t('ENOUGH ROWS')}</StateChip>;
}
