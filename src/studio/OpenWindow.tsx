import { Plus, Upload } from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useFleet, useSavedWorkflows, useSavedWorkflowVersion } from '../api/queries';
import type { FleetEntry, NodeDescription, SavedWorkflow } from '../api/types';
import { ArchiveButton } from '../archive/ArchiveButton';
import { Button, Modal, Pager, SearchBox, Segmented, Spinner, WindowFoot } from '../components/ui';
import { EditDescription } from '../edit/details';
import { AgentRelease } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite, useSelectedProject } from '../projects/ProjectContext';
import { MiniGraph } from './MiniGraph';
import { useAgentWorkflow } from './useAgentWorkflow';

const PAGE = 6;

interface OpenWindowProps {
  specs: NodeDescription[];
  /** The saved workflow that is open now. */
  current?: number;
  onOpen: (id: number, version: number) => void;
  /** Opens the board with an agent version. */
  onAgent: (project: string, agent: string, number: number) => void;
  onBlank: () => void;
  onImport?: (file: File) => void;
  onClose: () => void;
}

/** What the board can open: a saved workflow, an agent, a file or nothing (canvas: Open). */
export function OpenWindow({ specs, current, onOpen, onAgent, onBlank, onImport, onClose }: OpenWindowProps) {
  const saved = useSavedWorkflows();
  const fleet = useFleet();
  const project = useSelectedProject();
  const canArchive = useCanWrite('run.create');
  const [kind, setKind] = useState<'saved' | 'agent'>('saved');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const agents = useMemo(() => AgentRelease.fromFleet((fleet.data ?? []).filter((entry) => !project || entry.project === project)).map((agent) => agent.candidate ?? agent.head), [fleet.data, project]);
  const wanted = search.trim().toLowerCase();
  const workflows = (saved.data ?? []).filter((item) => `${item.name} ${item.description}`.toLowerCase().includes(wanted));
  const found = agents.filter((entry) => entry.agent.toLowerCase().includes(wanted));
  const total = kind === 'saved' ? workflows.length : found.length;
  const then = (work: () => void) => () => {
    onClose();
    work();
  };
  const show = (next: 'saved' | 'agent') => {
    setKind(next);
    setOffset(0);
  };
  return (
    <Modal wide title={t('Open')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchBox
            label={t('Find a workflow or an agent')}
            value={search}
            onChange={(value) => {
              setSearch(value);
              setOffset(0);
            }}
          />
          <Segmented
            label={t('Kind')}
            value={kind}
            onChange={show}
            options={[
              { value: 'saved', label: t('Saved {0}', saved.data?.length ?? 0) },
              { value: 'agent', label: t('From an agent {0}', agents.length) },
            ]}
          />
        </div>
        {saved.isPending ? (
          <Spinner />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {kind === 'saved'
              ? workflows.slice(offset, offset + PAGE).map((item) => <SavedCard key={item.id} specs={specs} saved={item} current={item.id === current} canChange={canArchive} onOpen={then(() => onOpen(item.id, item.latest.number))} />)
              : found.slice(offset, offset + PAGE).map((entry) => <AgentCard key={entry.ref} specs={specs} entry={entry} onOpen={then(() => onAgent(entry.project, entry.agent, entry.number))} />)}
          </div>
        )}
        {!saved.isPending && total === 0 && <p className="py-6 text-center text-sm text-ink-muted">{wanted ? t('Nothing fits this search.') : kind === 'saved' ? t('No saved workflows yet. Click Save to keep this one.') : t('The project has no agent yet.')}</p>}
        <Pager offset={offset} limit={PAGE} total={total} onChange={setOffset} />
        <WindowFoot onCancel={onClose}>
          {onImport && (
            <>
              <input ref={file} type="file" accept=".yaml,.yml" className="hidden" aria-label={t('Import YAML file')} onChange={(event) => event.target.files?.[0] && then(() => onImport(event.target.files![0]))()} />
              <Button onClick={() => file.current?.click()}>
                <Upload aria-hidden className="size-4" /> {t('Import YAML')}
              </Button>
            </>
          )}
          <Button onClick={then(onBlank)}>
            <Plus aria-hidden className="size-4" /> {t('Empty canvas')}
          </Button>
        </WindowFoot>
      </div>
    </Modal>
  );
}

function SavedCard({ specs, saved, current, canChange, onOpen }: { specs: NodeDescription[]; saved: SavedWorkflow; current: boolean; canChange: boolean; onOpen: () => void }) {
  const version = useSavedWorkflowVersion(saved.id, saved.latest.number).data;
  return (
    <Frame
      name={saved.name}
      line={[`v${saved.latest.number}`, saved.latest.created_by, formatAgo(saved.latest.created_at)].filter(Boolean).join(', ')}
      current={current}
      onOpen={onOpen}
      picture={version && <MiniGraph workflow={version.workflow} specs={specs} />}
      actions={
        canChange && (
          <>
            <EditDescription kind="workflow" id={saved.id} name={saved.name} description={saved.description} />
            <ArchiveButton small thing={{ kind: 'workflow', key: String(saved.id) }} name={saved.name} />
          </>
        )
      }
    />
  );
}

function AgentCard({ specs, entry, onOpen }: { specs: NodeDescription[]; entry: FleetEntry; onOpen: () => void }) {
  const { workflow, parts } = useAgentWorkflow(entry.project, entry.agent, entry.number);
  const shown = workflow ?? parts;
  return <Frame name={`${entry.agent} v${entry.number}`} line={t('its questions, its steps and its gate')} onOpen={onOpen} picture={shown && <MiniGraph workflow={shown} specs={specs} />} />;
}

function Frame({ name, line, current = false, picture, actions, onOpen }: { name: string; line: string; current?: boolean; picture: ReactNode; actions?: ReactNode; onOpen: () => void }) {
  return (
    <div className={cn('relative flex flex-col rounded-xl border bg-canvas/60 transition-colors', current ? 'border-primary-500' : 'border-line-strong hover:border-primary-400')}>
      <button type="button" onClick={onOpen} className="flex cursor-pointer flex-col gap-2 p-3 text-left">
        {picture ?? <span className="h-[92px] w-full animate-pulse rounded-lg bg-well" />}
        <span className="pr-16 text-sm font-semibold [overflow-wrap:anywhere] text-strong">{name}</span>
        <span className="text-xs text-ink-muted">{line}</span>
      </button>
      {actions && <span className="absolute right-1.5 bottom-7 flex">{actions}</span>}
    </div>
  );
}
