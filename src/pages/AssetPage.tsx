import { FileUp, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useDescribe, useRenameAsset } from '../api/edits';
import { useAsset, useMarkOfficial, useProjects } from '../api/queries';
import type { AssetDetail, AssetKind } from '../api/types';
import { ArchiveButton } from '../archive/ArchiveButton';
import { UseInAgent } from '../assets/UseInAgent';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, EmptyState, ErrorState, Mono, Spinner, StateChip, Table, Tabs, Td, Th, useToast, type TabItem } from '../components/ui';
import { DataPath } from '../data/DataPath';
import { DatasetFields } from '../data/DatasetFields';
import { DataShell } from '../data/DataShell';
import { DetailsForm } from '../data/DetailsForm';
import { DocumentContent } from '../data/DocumentContent';
import { DocumentPieces } from '../data/DocumentPieces';
import { useFields, useRows } from '../data/api';
import { RowsWorkbench } from '../data/RowsWorkbench';
import { t } from '../i18n';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';

type Tab = 'content' | 'fields' | 'pieces' | 'versions' | 'uses' | 'settings';

/** One dataset or one document: what is in it, its versions and who uses it. */
export function AssetPage({ kind }: { kind: AssetKind }) {
  const id = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const detail = useAsset(id);
  const canWrite = useCanWrite('asset.write');
  // ?add=1: the page opens with a new row.
  const [added, setAdded] = useState(params.get('add') ? 1 : 0);
  const dataset = kind === 'dataset';
  const fields = useFields(id, kind === 'dataset');
  const back = { to: DataPath.list(kind), label: dataset ? t('Datasets') : t('Documents') };
  const asset = detail.data;
  if (!asset) {
    return (
      <DataShell title={dataset ? t('Dataset') : t('Document')} back={back}>
        {detail.error ? <ErrorState error={detail.error} /> : <Spinner />}
      </DataShell>
    );
  }
  const newest = asset.latest?.number ?? 1;
  const number = Number(params.get('v')) || newest;
  const version = asset.history.find((item) => item.number === number);
  const uses = [...new Set(asset.history.flatMap((item) => item.used_by ?? []))];
  const tabs: TabItem<Tab>[] = [
    { value: 'content', label: dataset ? t('Rows') : t('Content'), count: dataset ? (version?.rows ?? undefined) : undefined },
    dataset ? { value: 'fields', label: t('Fields'), count: fields.data?.fields.length } : { value: 'pieces', label: t('Pieces') },
    { value: 'versions', label: t('Versions'), count: asset.history.length },
    { value: 'uses', label: t('Used by'), count: uses.length },
    { value: 'settings', label: t('Settings') },
  ];
  const tab = tabs.find((item) => item.value === params.get('tab'))?.value ?? 'content';
  const go = (change: { tab?: Tab; v?: number }) => {
    const next = new URLSearchParams(params);
    if (change.tab) next.set('tab', change.tab);
    if (change.v) next.set('v', String(change.v));
    setParams(next, { replace: true });
  };
  const line = [
    dataset ? t('{0} rows', version?.rows ?? 0) : t('{0} KB', Math.ceil((version?.size_bytes ?? 0) / 1024)),
    number === newest ? t('version {0}', number) : t('version {0}, the newest is {1}', number, newest),
    uses.length ? t('used by {0}', [...new Set(uses.map((ref) => ref.split('/').at(-1)!.split('@')[0]))].join(', ')) : t('no agent uses it'),
  ].join(' · ');
  return (
    <DataShell
      title={asset.name}
      line={line}
      back={back}
      actions={
        canWrite && (
          <>
            {dataset && <UseInAgent asset={asset} />}
            <Link to={`${DataPath.asset(kind, asset.id).split('?')[0]}/new`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
              <FileUp aria-hidden className="size-4" /> {t('New version from a file')}
            </Link>
            {dataset && (
              <Button
                onClick={() => {
                  if (tab !== 'content') go({ tab: 'content' });
                  setAdded(added + 1);
                }}
              >
                <Plus aria-hidden className="size-4" /> {t('Add a row')}
              </Button>
            )}
          </>
        )
      }
    >
      <Card className="overflow-hidden">
        <div className="px-[18px] pt-4">
          <Tabs pills label={t('Sections')} items={tabs} value={tab} onChange={(value) => go({ tab: value })} />
        </div>
        {dataset && tab === 'content' && <DatasetRows key={number} asset={asset} number={number} newest={newest} canWrite={canWrite} find={params.get('find') ?? ''} added={added} />}
        <div key={`${tab}-${number}`} role="tabpanel" aria-label={tabs.find((item) => item.value === tab)?.label} className={cn('eb-enter flex flex-col gap-4 p-[18px]', dataset && tab === 'content' && 'hidden')}>
          {tab === 'content' && !dataset && <DocumentContent id={asset.id} number={number} />}
          {tab === 'fields' && <DatasetFields id={asset.id} canWrite={canWrite} />}
          {tab === 'pieces' && <DocumentPieces id={asset.id} number={number} />}
          {tab === 'versions' && <Versions asset={asset} shown={number} onShow={(v) => go({ v, tab: 'content' })} />}
          {tab === 'uses' && <Uses uses={uses} />}
          {tab === 'settings' && <AssetSettings asset={asset} disabled={!canWrite} />}
        </div>
      </Card>
    </DataShell>
  );
}

interface DatasetRowsProps {
  asset: AssetDetail;
  number: number;
  newest: number;
  canWrite: boolean;
  find: string;
  added: number;
}

function DatasetRows({ asset, number, ...rest }: DatasetRowsProps) {
  const rows = useRows(asset.id, number);
  const fields = useFields(asset.id);
  if (rows.error) return <ErrorState error={rows.error} />;
  // Without the rules the rows still open for writing.
  if (!rows.data || fields.isPending) return <Spinner />;
  return <RowsWorkbench asset={asset} number={number} initial={rows.data} rules={fields.data?.fields.map((field) => field.rule) ?? []} {...rest} />;
}

function Versions({ asset, shown, onShow }: { asset: AssetDetail; shown: number; onShow: (number: number) => void }) {
  const access = useAccess();
  const projects = useProjects();
  const mark = useMarkOfficial(asset.id);
  const toast = useToast();
  const dataset = asset.kind === 'dataset';
  const team = projects.data?.find((project) => project.slug === asset.project)?.team ?? null;
  const canMark = dataset && (access?.canIn('dataset.mark_official', team, asset.project) ?? false);
  const setOfficial = (version: number | null) =>
    mark.mutate(
      { version, reason: '' },
      {
        onSuccess: () => toast(version === null ? t('{0} has no official version.', asset.name) : t('{0} v{1} is official.', asset.name, version), 'success'),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <>
      {dataset && <p className="text-sm text-ink-muted">{t('A gate asks the official version. Without one it asks the newest.')}</p>}
      <Table aria-label={t('Versions')}>
        <thead>
          <tr>
            <Th>{t('Version')}</Th>
            <Th>{t('What changed')}</Th>
            <Th>{dataset ? t('Rows') : t('Size')}</Th>
            <Th>{t('By')}</Th>
            <Th>{t('Gates of')}</Th>
            {dataset && <Th>{t('Official')}</Th>}
          </tr>
        </thead>
        <tbody>
          {asset.history.map((version) => (
            <tr key={version.number} className={cn(version.number === shown && 'bg-amber-soft/45')}>
              <Td>
                <button type="button" onClick={() => onShow(version.number)} className="cursor-pointer py-1 font-mono font-semibold text-strong hover:underline" title={`sha256 ${version.sha256}`}>
                  @{version.number}
                </button>
              </Td>
              <Td className="max-w-sm">{version.note || t('upload')}</Td>
              <Td className="font-mono text-xs">{dataset ? version.rows : t('{0} KB', Math.ceil(version.size_bytes / 1024))}</Td>
              <Td>
                {version.created_by ?? t('unknown')} · {formatDate(version.created_at)}
              </Td>
              <Td>{version.used_by?.join(', ') || '–'}</Td>
              {dataset && (
                <Td>
                  {asset.official === version.number ? (
                    <span className="flex items-center gap-2">
                      <StateChip tone="good">{t('OFFICIAL')}</StateChip>
                      {canMark && (
                        <Button size="sm" variant="ghost" busy={mark.isPending} onClick={() => setOfficial(null)}>
                          {t('Clear official')}
                        </Button>
                      )}
                    </span>
                  ) : (
                    canMark && (
                      <Button size="sm" busy={mark.isPending} onClick={() => setOfficial(version.number)}>
                        {t('Make official')}
                      </Button>
                    )
                  )}
                </Td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}

function Uses({ uses }: { uses: string[] }) {
  if (uses.length === 0) return <EmptyState title={t('No agent uses it yet.')}>{t('The page of an agent chooses its questions and its documents.')}</EmptyState>;
  return (
    <ul aria-label={t('Used by')} className="flex flex-wrap gap-2">
      {uses.map((agent) => (
        <li key={agent}>
          <Link to={`/agents/${agent}`} className="block rounded-[10px] bg-well px-4 py-2.5 hover:text-link">
            <Mono>{agent}</Mono>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function AssetSettings({ asset, disabled }: { asset: AssetDetail; disabled: boolean }) {
  const navigate = useNavigate();
  const rename = useRenameAsset();
  const describe = useDescribe();
  const key = String(asset.id);
  return (
    <DetailsForm
      key={`${asset.name}/${asset.description}`}
      name={asset.name}
      description={asset.description}
      disabled={disabled}
      onRename={(name) => rename.mutateAsync({ key, name })}
      onDescribe={(description) => describe.mutateAsync({ kind: 'asset', key, description })}
    >
      <ArchiveButton thing={{ kind: 'asset', key }} name={asset.name} onDone={() => void navigate(DataPath.list(asset.kind))} />
    </DetailsForm>
  );
}
