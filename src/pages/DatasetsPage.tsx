import { CircleCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { OwnQuestions } from '../agent/OwnQuestions';
import { useAsset, useAssets, useGateSettings, useMarkOfficial, useProjects } from '../api/queries';
import type { AssetDetail, AssetKind, AssetRecord } from '../api/types';
import { RowEditor } from '../assets/RowEditor';
import { AgentUpload } from '../assets/AgentUpload';
import { UploadForm } from '../assets/UploadForm';
import { UseInAgent } from '../assets/UseInAgent';
import { TraceImports } from '../imports/TraceImports';
import { ArchiveButton } from '../archive/ArchiveButton';
import { EditDescription } from '../edit/details';
import { useCanWrite, useSelectedProject } from '../projects/ProjectContext';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, Chips, EmptyState, ErrorState, Mono, PageHeader, Spinner, StateChip, Table, Td, Th, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';
import { DataTabs } from '../layout/AreaTabs';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { t } from '../i18n';

type Tab = 'all' | AssetKind | 'imports';
const TABS: Tab[] = ['all', 'dataset', 'corpus', 'imports'];

/** Golden sets, corpora and trace imports (canvas: Datasets). */
export function DatasetsPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab') as Tab | null;
  const tab: Tab = raw && TABS.includes(raw) ? raw : 'all';
  const datasets = useAssets('dataset');
  const corpora = useAssets('corpus');
  const count = (items: unknown[] | undefined) => (items ? ` ${items.length}` : '');

  const imports = tab === 'imports';
  const project = useSelectedProject();
  return (
    <Page>
      <PageHeader crumb={`${project ?? t('All projects')} / ${t('Data')}`} title={imports ? t('From production') : t('Datasets')} />
      <DataTabs />
      {!imports && (
        <Chips
          label={t('Kind')}
          value={tab}
          onChange={(value) => setParams(value === 'all' ? {} : { tab: value })}
          options={[
            { value: 'all', label: t('All{0}', datasets.data && corpora.data ? ` ${datasets.data.length + corpora.data.length}` : '') },
            { value: 'dataset', label: t('Golden sets{0}', count(datasets.data)) },
            { value: 'corpus', label: t('Corpora{0}', count(corpora.data)) },
          ]}
        />
      )}
      {imports ? <TraceImports /> : <Assets key={tab} kinds={tab === 'all' ? ['dataset', 'corpus'] : [tab]} />}
    </Page>
  );
}

function Assets({ kinds }: { kinds: AssetKind[] }) {
  const [params, setParams] = useSearchParams();
  const datasets = useAssets('dataset');
  const corpora = useAssets('corpus');
  const canWrite = useCanWrite('asset.write');
  const project = useSelectedProject();
  const [uploaded, setUploaded] = useState<AssetDetail | null>(null);
  const lists = kinds.map((kind) => (kind === 'dataset' ? datasets : corpora));
  const error = lists.find((list) => list.error)?.error;
  const pending = lists.some((list) => list.isPending);
  const assets = lists.flatMap((list) => list.data ?? []);
  const selectedId = Number(params.get('id')) || assets[0]?.id || null;
  const detail = useAsset(selectedId);
  const number = Number(params.get('v')) || detail.data?.latest?.number || null;
  const select = (id: number, version?: number) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('id', String(id));
      if (version) next.set('v', String(version));
      else next.delete('v');
      return next;
    });

  // An agent page opened the upload: its questions go to that agent.
  const target = params.get('for')?.split('/');
  const forAgent = target?.length === 2 && target[0] === project ? target : null;
  const upload = canWrite && (
    // "All" uploads a golden set; the Corpora chip uploads a document.
    <div id="upload" className="scroll-mt-24">
      {forAgent ? (
        <AgentUpload project={forAgent[0]} agent={forAgent[1]} />
      ) : (
        <UploadForm
          kind={kinds[0]}
          onCreated={(asset) => {
            setUploaded(asset);
            select(asset.id);
          }}
        />
      )}
    </div>
  );
  if (error) return <ErrorState error={error} />;
  if (pending) return <Spinner />;
  if (assets.length === 0) {
    return (
      <>
        <Card>
          <EmptyState title={kinds.length > 1 ? t('No datasets or corpora yet.') : kinds[0] === 'dataset' ? t('No datasets yet.') : t('No corpora yet.')}>
            {kinds.includes('dataset')
              ? t('Upload a JSONL golden set below. An agent can then gate on it (Gate settings on the agent page).')
              : t('Upload a PDF, Word or text document below. The RAG lab and workflows read it by its sha256.')}
          </EmptyState>
        </Card>
        {upload}
      </>
    );
  }
  return (
    <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-3.5">
        {uploaded && <Uploaded key={uploaded.id} asset={uploaded} />}
        <Card className="overflow-hidden">
          <CardHeader title={kinds.length > 1 ? t('Datasets and corpora') : kinds[0] === 'dataset' ? t('Datasets') : t('Corpora')} />
          <Table aria-label={t('Datasets')}>
            <thead>
              <tr>
                <Th>{t('Name')}</Th>
                <Th>{t('Rows')}</Th>
                <Th>{t('Newest')}</Th>
                <Th>{t('Agents that use it')}</Th>
                <Th>{t('Ready for a gate')}</Th>
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => (
                <AssetRow key={asset.id} asset={asset} chosen={asset.id === selectedId} onChoose={() => select(asset.id)} />
              ))}
            </tbody>
          </Table>
          <div className="flex flex-wrap justify-end gap-2 border-t border-line px-[18px] py-3">
            {canWrite && (
              <a href="#upload" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
                {t('Upload a file')}
              </a>
            )}
            <Link to="/datasets?tab=imports" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
              {t('Take from production')}
            </Link>
          </div>
        </Card>
        {detail.data && detail.data.kind === 'dataset' && number !== null && (
          <div id="rows" className="scroll-mt-24">
            <RowEditor assetId={detail.data.id} number={number} latest={detail.data.latest?.number ?? number} canWrite={canWrite} onSaved={(version) => select(detail.data.id, version.number)} />
          </div>
        )}
        {upload}
      </div>
      {detail.data && <Versions asset={detail.data} selected={number} onSelect={(version) => select(detail.data.id, version)} />}
    </div>
  );
}

/** Says that the upload worked. The form is below the list, so the page goes to this line. */
function Uploaded({ asset }: { asset: AssetDetail }) {
  const rows = asset.latest?.rows ?? 0;
  const needed = OwnQuestions.neededBy(asset.latest?.fields);
  return (
    <p
      role="status"
      ref={(line) => line?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })}
      className="eb-pop flex flex-wrap items-center gap-2 rounded-xl border border-pass bg-pass-bg/45 px-[18px] py-3 text-sm text-ink"
    >
      <CircleCheck aria-hidden className="size-5 shrink-0 text-pass" />
      {asset.kind === 'dataset' ? t('{0} is uploaded: {1} rows, version 1.', asset.name, rows) : t('{0} is uploaded, version 1.', asset.name)}
      {asset.kind === 'dataset' && rows < needed && <span className="text-warn">{t('A gate needs {0} rows: add {1} more.', needed, needed - rows)}</span>}
      {asset.kind === 'dataset' && <UseInAgent asset={asset} />}
    </p>
  );
}

function AssetRow({ asset, chosen, onChoose }: { asset: AssetRecord; chosen: boolean; onChoose: () => void }) {
  const { latest } = asset;
  const rows = latest?.rows ?? 0;
  return (
    <tr onClick={onChoose} className={cn('cursor-pointer', chosen && 'bg-amber-soft/45')}>
      <Td>
        <button type="button" aria-pressed={chosen} className="text-left font-semibold text-strong hover:underline">
          {asset.name}
        </button>
        {asset.kind === 'corpus' && <span className="block text-xs text-ink-muted">{t('corpus')}</span>}
      </Td>
      <Td className="font-mono text-xs">{asset.kind === 'dataset' ? rows : '–'}</Td>
      <Td className="font-mono text-xs">{latest ? `@${latest.number}` : '–'}</Td>
      <Td className="text-xs text-ink-muted">{asset.used_by?.join(', ') || '–'}</Td>
      <Td>
        {asset.kind === 'dataset' && <GateReady asset={asset} />}
      </Td>
    </tr>
  );
}

/** The agent says how many rows it needs, so without an agent the page takes the usual number. */
function GateReady({ asset }: { asset: AssetRecord }) {
  const rows = asset.latest?.rows ?? 0;
  const [project, agent] = (asset.used_by?.[0] ?? '/').split('/');
  const settings = useGateSettings(project, agent, Boolean(agent)).data;
  const used = settings && OwnQuestions.of(settings);
  if (used && !used.none) return <StateChip tone={used.few ? 'wait' : 'good'}>{used.few ? t('{0} MISSING', used.least - used.rows) : t('YES')}</StateChip>;
  const needed = OwnQuestions.neededBy(asset.latest?.fields);
  if (rows < needed) return <StateChip tone="wait">{t('{0} ROWS MISSING', needed - rows)}</StateChip>;
  return <StateChip tone="none">{t('NO AGENT YET')}</StateChip>;
}

/** The versions of one asset as a timeline (canvas: Datasets aside). */
function Versions({ asset, selected, onSelect }: { asset: AssetDetail; selected: number | null; onSelect: (number: number) => void }) {
  const access = useAccess();
  const projects = useProjects();
  const canArchive = useCanWrite('asset.write');
  const mark = useMarkOfficial(asset.id);
  const toast = useToast();
  const team = projects.data?.find((project) => project.slug === asset.project)?.team ?? null;
  const canMark = asset.kind === 'dataset' && (access?.canIn('dataset.mark_official', team, asset.project) ?? false);
  const setOfficial = (version: number | null) =>
    mark.mutate(
      { version, reason: '' },
      {
        onSuccess: () => toast(version === null ? t('{0} has no official version.', asset.name) : t('{0} v{1} is official.', asset.name, version), 'success'),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <Card aria-label={t('{0}, versions', asset.name)} className="overflow-hidden">
      <CardHeader title={t('Versions of {0}', asset.name)} actions={
          canArchive && (
            <span className="flex">
              <EditDescription kind="asset" id={asset.id} name={asset.name} description={asset.description} />
              <ArchiveButton small thing={{ kind: 'asset', key: String(asset.id) }} name={asset.name} />
            </span>
          )
        }
      />
      {asset.description && <p className="px-[18px] pb-3 text-[13px] text-ink-soft">{asset.description}</p>}
      <ol>
        {asset.history.map((version) => {
          const official = asset.official === version.number;
          const chosen = version.number === selected;
          return (
            <li key={version.number} className={cn('flex items-start gap-3 border-t border-line px-[18px] py-2.5', chosen && 'bg-amber-soft/45')}>
              <button type="button" onClick={() => onSelect(version.number)} aria-pressed={chosen} className="flex min-w-0 flex-1 cursor-pointer gap-3 text-left text-[13px]">
                <span className="font-mono text-strong">@{version.number}</span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-ink">{version.note || t('upload')}</span>
                  <span className="text-xs text-ink-muted">
                    {asset.kind === 'dataset' ? t('{0} rows', version.rows) : t('{0} KB', Math.ceil(version.size_bytes / 1024))} · {version.created_by ?? t('unknown')} · {formatDate(version.created_at)}
                    {version.used_by?.length ? t(' · gates of {0}', version.used_by.join(', ')) : ''}
                  </span>
                  <Mono className="text-[11px] text-ink-muted" title={version.sha256}>
                    {version.sha256.slice(0, 12)}…
                  </Mono>
                </span>
              </button>
              {official ? (
                <span className="flex flex-col items-end gap-1.5">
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
            </li>
          );
        })}
      </ol>
      {asset.kind === 'dataset' && <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-soft">{t('A gate uses the official version. When it changes, the next nightly check runs again.')}</p>}
    </Card>
  );
}
