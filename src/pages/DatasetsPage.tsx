import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useAssets } from '../api/queries';
import type { AssetRecord } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, Chips, EmptyState, ErrorState, Pager, Progress, SearchBox, Spinner, Table, Td, Th, VerdictBadge } from '../components/ui';
import { DataPath } from '../data/DataPath';
import { DataShell } from '../data/DataShell';
import { useRowNeeds, type RowNeed } from '../data/RowNeeds';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';

const PAGE = 20;
type Show = 'all' | 'missing' | 'unused';

/** The datasets of the project. */
export function DatasetsPage() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const moved = DataPath.moved(pathname, params);
  return moved ? <Navigate to={moved} replace /> : <DatasetList />;
}

/** How many rows each dataset has for a gate (canvas: Datasets). */
function DatasetList() {
  const assets = useAssets('dataset');
  const all = assets.data ?? [];
  const needs = useRowNeeds(all);
  const canWrite = useCanWrite('asset.write');
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<Show>('all');
  const [offset, setOffset] = useState(0);
  const named = all.filter((asset) => AssetWords.of(asset).includes(search.trim().toLowerCase()));
  const groups: Record<Show, AssetRecord[]> = {
    all: named,
    missing: named.filter((asset) => needs.get(asset.id)!.rows < needs.get(asset.id)!.needed),
    unused: named.filter((asset) => !asset.used_by?.length),
  };
  const found = groups[show];
  const add = canWrite && <AddLink to="/datasets/new">{t('New dataset')}</AddLink>;
  const filter = (change: () => void) => {
    change();
    setOffset(0);
  };
  return (
    <DataShell title={t('Datasets')} actions={all.length > 0 && add}>
      {assets.error ? (
        <ErrorState error={assets.error} />
      ) : !assets.data ? (
        <Spinner />
      ) : all.length === 0 ? (
        <Card>
          <EmptyState title={t('No datasets yet.')}>
            {t('Write your questions in a CSV or JSONL file, one in each row, with the answer that you expect.')}
            {add && <span className="mt-4 flex justify-center">{add}</span>}
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            <SearchBox label={t('Find a dataset')} value={search} onChange={(value) => filter(() => setSearch(value))} />
            <Chips
              label={t('State')}
              value={show}
              onChange={(value) => filter(() => setShow(value))}
              options={[
                { value: 'all', label: t('All {0}', groups.all.length) },
                { value: 'missing', label: t('Rows missing {0}', groups.missing.length) },
                { value: 'unused', label: t('Not used {0}', groups.unused.length) },
              ]}
            />
          </div>
          {found.length === 0 ? (
            <p className="text-sm text-ink-muted">{t('Nothing fits this search.')}</p>
          ) : (
            <Card className="overflow-hidden">
              <Table aria-label={t('Datasets')}>
                <thead>
                  <tr>
                    <Th className="pl-[18px]">{t('Name')}</Th>
                    <Th className="w-[19%]">{t('Rows for a gate')}</Th>
                    <Th>{t('Newest')}</Th>
                    <Th>{t('Used by')}</Th>
                    <Th>{t('Last gate')}</Th>
                    <Th>{t('Changed')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {found.slice(offset, offset + PAGE).map((asset) => (
                    <AssetLine key={asset.id} asset={asset}>
                      <Td>
                        <RowsForGate need={needs.get(asset.id)!} />
                      </Td>
                      <AssetCells asset={asset} gate={needs.get(asset.id)!.gate} />
                    </AssetLine>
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

/** The documents that the agents of the project search. */
export function DocumentsPage() {
  const assets = useAssets('corpus');
  const canWrite = useCanWrite('asset.write');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const found = (assets.data ?? []).filter((asset) => AssetWords.of(asset).includes(search.trim().toLowerCase()));
  const add = canWrite && <AddLink to="/documents/new">{t('New document')}</AddLink>;
  return (
    <DataShell title={t('Documents')} actions={Boolean(assets.data?.length) && add}>
      {assets.error ? (
        <ErrorState error={assets.error} />
      ) : !assets.data ? (
        <Spinner />
      ) : assets.data.length === 0 ? (
        <Card>
          <EmptyState title={t('No documents yet.')}>
            {t('Add a PDF, a Word file or a plain text. An agent can then answer from it.')}
            {add && <span className="mt-4 flex justify-center">{add}</span>}
          </EmptyState>
        </Card>
      ) : (
        <>
          <SearchBox
            label={t('Find a document')}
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
              <Table aria-label={t('Documents')}>
                <thead>
                  <tr>
                    <Th className="pl-[18px]">{t('Name')}</Th>
                    <Th>{t('Size')}</Th>
                    <Th>{t('Newest')}</Th>
                    <Th>{t('Used by')}</Th>
                    <Th>{t('Changed')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {found.slice(offset, offset + PAGE).map((asset) => (
                    <AssetLine key={asset.id} asset={asset}>
                      <Td>{t('{0} KB', Math.ceil((asset.latest?.size_bytes ?? 0) / 1024))}</Td>
                      <AssetCells asset={asset} />
                    </AssetLine>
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

class AssetWords {
  static of(asset: AssetRecord): string {
    return `${asset.name} ${asset.description} ${asset.used_by?.join(' ') ?? ''}`.toLowerCase();
  }
}

function AddLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
      <Plus aria-hidden className="size-4" /> {children}
    </Link>
  );
}

/** A whole line goes to the page of the dataset or document. */
function AssetLine({ asset, children }: { asset: AssetRecord; children: React.ReactNode }) {
  const navigate = useNavigate();
  const to = DataPath.asset(asset.kind, asset.id);
  return (
    <tr className="cursor-pointer transition-colors hover:bg-raised/40" onClick={(event) => !(event.target as HTMLElement).closest('a') && navigate(to)}>
      <Td className="py-3 pl-[18px]">
        <Link to={to} className="text-sm font-semibold text-strong hover:underline">
          {asset.name}
        </Link>
        {asset.description && <span className="block max-w-md truncate text-xs text-ink-muted">{asset.description}</span>}
      </Td>
      {children}
    </tr>
  );
}

function AssetCells({ asset, gate }: { asset: AssetRecord; gate?: RowNeed['gate'] }) {
  return (
    <>
      <Td className="font-mono text-xs">{asset.latest ? `@${asset.latest.number}` : '–'}</Td>
      <Td>{asset.used_by?.map((ref) => ref.split('/').at(-1)).join(', ') || <span className="text-ink-muted">{t('no agent')}</span>}</Td>
      {asset.kind === 'dataset' && (
        <Td>
          {gate ? (
            <Link to={`/gates/${gate.id}`}>
              <VerdictBadge verdict={gate.verdict} />
            </Link>
          ) : (
            <span className="text-ink-muted">–</span>
          )}
        </Td>
      )}
      <Td className="whitespace-nowrap text-ink-muted">{asset.latest && [asset.latest.created_by, formatAgo(asset.latest.created_at)].filter(Boolean).join(', ')}</Td>
    </>
  );
}

function RowsForGate({ need: { rows, needed } }: { need: RowNeed }) {
  return (
    <span className="flex flex-col gap-1.5 pr-4">
      <span>
        <b className="text-strong">{rows}</b> <span className="text-xs text-ink-muted">{t('of {0}', needed)}</span>
      </span>
      <Progress value={Math.min(1, rows / needed)} tone={rows < needed ? 'amber' : 'pass'} label={t('Rows for a gate')} />
    </span>
  );
}
