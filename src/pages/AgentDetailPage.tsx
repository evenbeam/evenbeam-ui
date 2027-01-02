import { Code, Play, Plus, Workflow } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { AgentOverview } from '../agent/AgentOverview';
import { CompareWindow } from '../agent/CompareWindow';
import { FirstGate, ShowGateIntro } from '../agent/FirstGate';
import { GatesTable } from '../agent/GatesTable';
import { Initials } from '../agent/Initials';
import { OpenWorkLine } from '../agent/OpenWorkLine';
import { OwnQuestions } from '../agent/OwnQuestions';
import { QuestionsTab } from '../agent/QuestionsTab';
import { RunGateWindow } from '../agent/RunGateWindow';
import { SettingsTab } from '../agent/SettingsTab';
import { StageWindow } from '../agent/StageWindow';
import { StateCard } from '../agent/StateCard';
import { UseWindow } from '../agent/UseWindow';
import { VersionChange } from '../agent/VersionChange';
import { VersionChart } from '../agent/VersionChart';
import { VersionResults } from '../agent/VersionResults';
import { VersionsTable } from '../agent/VersionsTable';
import { useAgent, useAgentDatasets, useAgentGates, useGateSettings, useOpenWork, useProjectNotes, useVersions } from '../api/queries';
import type { Agent, Stage, Version } from '../api/types';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, EmptyState, ErrorState, Modal, Spinner, Tabs, type TabItem } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { usePageTitle } from '../lib/usePageTitle';
import { cn } from '../lib/utils';
import { AgentComments, notesOfAgent } from '../notes/AgentComments';
import { NewVersion } from './AgentForms';

const TABS = ['versions', 'gates', 'datasets', 'settings', 'comments'] as const;
type Tab = (typeof TABS)[number];
type Open = { kind: 'details' | 'compare' | 'gate' | 'use'; number: number } | { kind: 'version' };

/** One agent (canvas: Agent). The address keeps the version, the tab and an open stage change. */
export function AgentDetailPage() {
  const { project = '', agent = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const record = useAgent(project, agent);
  const versions = useVersions(project, agent);
  const gates = useAgentGates(project, agent).data ?? [];
  const access = useAccess();
  const datasets = useAgentDatasets(project, agent);
  const work = (useOpenWork(project).data ?? []).filter((item) => item.agent === `${project}/${agent}`);
  const settings = useGateSettings(project, agent).data;
  const questions = settings && OwnQuestions.of(settings);
  const notes = useProjectNotes(project);
  const [open, setOpen] = useState<Open | null>(null);
  usePageTitle(agent);

  const error = record.error ?? versions.error;
  if (error) {
    return (
      <Page>
        <ErrorState error={error} />
      </Page>
    );
  }
  if (!record.data || !versions.data) return <Spinner />;

  const data = record.data;
  const list = [...versions.data].sort((a, b) => b.number - a.number);
  const selected = list.find((version) => version.number === Number(params.get('v'))) ?? VersionResults.inWork(list);
  const canCreate = access?.canIn('version.create', data.team, data.project) ?? false;
  const canRun = access?.canIn('run.create', data.team, data.project) ?? false;
  const canGate = access?.canIn('gate.run', data.team, data.project) ?? false;
  const go = (change: { v?: number; tab?: Tab; move?: Stage | null }) => {
    const next = new URLSearchParams(params);
    if (change.v !== undefined) next.set('v', String(change.v));
    if (change.tab) next.set('tab', change.tab);
    if (change.move) next.set('move', change.move);
    else next.delete('move');
    setParams(next, { replace: true });
  };
  const newVersion = (
    <NewVersion
      agent={data}
      key={selected?.number ?? 0}
      draft={selected?.spec ?? (params.has('model') ? { model: params.get('model')!, prompt: { system: params.get('system') ?? '' } } : undefined)}
      onCancel={selected ? () => setOpen(null) : undefined}
      onCreated={(number) => {
        setOpen(null);
        go({ v: number, tab: 'versions' });
      }}
    />
  );

  if (!selected) {
    return (
      <Page>
        <AgentHeader agent={data} />
        <Card>
          <EmptyState title={t('No versions yet.')}>
            {canCreate ? t('Next step: create the first version below.') : t('An engineer of the team adds versions here or with the evenbeam CLI.')}
          </EmptyState>
        </Card>
        {canCreate && newVersion}
      </Page>
    );
  }

  const results = new VersionResults(list, gates);
  const wanted = params.get('tab') as Tab | null;
  const tab: Tab = wanted && TABS.includes(wanted) ? wanted : 'versions';
  const move = params.get('move') as Stage | null;
  const production = list.find((version) => version.stage === 'production');
  // The live version, or for the live one itself the newest other with a result.
  const beside = production && production !== selected ? production : list.find((version) => version !== selected && results.measured(version.number));
  const studio = (version: Version) => `/studio${data.type === 'code' ? '' : '/flow'}?agent=${data.project}/${data.slug}&v=${version.number}`;
  const findVersion = (number: number) => list.find((version) => version.number === number) ?? selected;
  const close = () => setOpen(null);
  const tabs: TabItem<Tab>[] = [
    { value: 'versions', label: t('Versions'), count: list.length },
    { value: 'gates', label: t('Gates'), count: gates.length },
    { value: 'datasets', label: t('Datasets'), count: datasets.data?.versions.length },
    { value: 'settings', label: t('Settings') },
    { value: 'comments', label: t('Comments'), count: notes.data && notesOfAgent(notes.data, agent).length },
  ];
  return (
    <Page>
      <AgentHeader agent={data}>
        <Button onClick={() => setOpen({ kind: 'use', number: selected.number })}>
          <Code aria-hidden className="size-4" /> {t('Use it')}
        </Button>
        {canRun && (
          <Link to={studio(selected)} title={t('Change the steps, try them and save a new version.')} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
            <Workflow aria-hidden className="size-4" /> {t('Open in Studio')}
          </Link>
        )}
      </AgentHeader>
      {work.map((item) => (
        <OpenWorkLine key={item.run.id} work={item} />
      ))}
      <StateCard
        agent={data}
        version={selected}
        production={production}
        started={list[list.length - 1].created_at}
        gate={results.newest(selected.number)}
        onMove={(to) => go({ move: to })}
        onGate={() => setOpen({ kind: 'gate', number: selected.number })}
        onNewVersion={() => setOpen({ kind: 'version' })}
      />
      {questions && !work.length && list.every((version) => !version.last_gate) && <FirstGate questions={questions} />}
      <Tabs pills label={t('Agent sections')} items={tabs} value={tab} onChange={(value) => go({ tab: value, move })} />
      <div key={tab} role="tabpanel" aria-label={tabs.find((item) => item.value === tab)?.label} className="eb-enter flex flex-col gap-3.5">
        {tab === 'versions' && (
          <>
            <div className={cn('grid gap-3.5', beside && 'lg:grid-cols-2')}>
              <VersionChart versions={list} results={results} selected={selected.number} onChoose={(number) => go({ v: number })} />
              {beside && (
                <VersionChange
                  before={selected === production ? selected : beside}
                  after={selected === production ? beside : selected}
                  results={results}
                  onCompare={list.length > 1 ? () => setOpen({ kind: 'compare', number: beside.number }) : undefined}
                />
              )}
            </div>
            <Card className="overflow-hidden">
              <CardHeader
                title={t('Versions')}
                actions={
                  canCreate && (
                    <Button size="sm" onClick={() => setOpen({ kind: 'version' })}>
                      <Plus aria-hidden className="size-4" /> {t('New version')}
                    </Button>
                  )
                }
              />
              <VersionsTable
                versions={list}
                results={results}
                selected={selected.number}
                onChoose={(number) => go({ v: number })}
                onDetails={(version) => setOpen({ kind: 'details', number: version.number })}
                onCompare={list.length > 1 ? (version) => setOpen({ kind: 'compare', number: version.number }) : undefined}
                onGate={canGate ? (version) => setOpen({ kind: 'gate', number: version.number }) : undefined}
                onStudio={canRun ? (version) => void navigate(studio(version)) : undefined}
                onUse={(version) => setOpen({ kind: 'use', number: version.number })}
              />
            </Card>
          </>
        )}
        {tab === 'gates' && (
          <>
            <Card className="overflow-hidden">
              <CardHeader
                title={t('Gates of every version')}
                actions={
                  <span className="flex items-center gap-3 text-xs text-ink-muted">
                    {settings?.suite}
                    {canGate && (
                      <Button size="sm" onClick={() => setOpen({ kind: 'gate', number: selected.number })}>
                        <Play aria-hidden className="size-4" /> {t('Run gate')}
                      </Button>
                    )}
                  </span>
                }
              />
              <GatesTable gates={gates} />
            </Card>
            <ShowGateIntro />
          </>
        )}
        {tab === 'datasets' && <QuestionsTab agent={data} version={selected} other={beside} results={results} />}
        {tab === 'settings' && <SettingsTab agent={data} version={selected} production={production} />}
        {tab === 'comments' && <AgentComments project={data.project} team={data.team ?? null} agent={data.slug} versions={list.map((version) => version.number)} shown={selected.number} />}
      </div>
      {move && <StageWindow key={`${selected.number}-${move}`} agent={data} version={selected} production={production} results={results} to={move} onClose={() => go({ move: null })} />}
      {open?.kind === 'use' && <UseWindow agent={data} version={findVersion(open.number)} onClose={close} />}
      {open?.kind === 'details' && <AgentOverview project={data.project} agent={data.slug} number={open.number} onClose={close} />}
      {open?.kind === 'gate' && <RunGateWindow agent={data} versions={list} results={results} number={open.number} onClose={close} />}
      {open?.kind === 'compare' && (
        <CompareWindow versions={list} gates={gates} results={results} from={open.number === selected.number ? (beside?.number ?? list[0].number) : open.number} to={selected.number} onClose={close} />
      )}
      {open?.kind === 'version' && (
        <Modal wide title={t('New version')} onClose={close}>
          {newVersion}
        </Modal>
      )}
    </Page>
  );
}

function AgentHeader({ agent, children }: { agent: Agent; children?: ReactNode }) {
  return (
    <>
      <nav aria-label={t('Breadcrumb')} className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
        <Link to="/agents" className="hover:text-ink">
          {t('Agents')}
        </Link>
        <span>/</span>
        <span className="text-ink">{agent.slug}</span>
      </nav>
      <header className="flex flex-wrap items-center gap-3">
        <Initials name={agent.slug} large />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-[26px] leading-tight font-semibold break-words text-strong">{agent.slug}</h1>
          <span className="text-[13px] text-ink-muted" title={agent.description || undefined}>
            {[t('{0} agent', t(agent.type)), t('owner {0}', agent.owner ?? t('none')), t('on call {0}', agent.on_call || t('none'))].join(' · ')}
          </span>
        </div>
        <span className="flex-1" />
        {children}
      </header>
    </>
  );
}
