import { ListChecks } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useGatePage, useRecentGates } from '../api/queries';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, Chips, EmptyState, ErrorState, PageHeader, Pager, SearchBox, Segmented, Spinner } from '../components/ui';
import { AgentGates, type GateGroup } from '../gates/AgentGates';
import { GatesInTime, GatesOfAgents } from '../gates/GatesOfAgents';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { useSelectedProject } from '../projects/ProjectContext';
import { useDebounced } from '../studio/useDebounced';

const VERDICTS = ['', 'running', 'PASS', 'FAIL', 'NOT_ENOUGH_DATA', 'ERROR', 'STOPPED'] as const;
const TRIGGERS = ['', 'manual', 'ci', 'nightly'] as const;
type Trigger = (typeof TRIGGERS)[number];
const TRIGGER_LABEL: Record<Trigger, string> = { '': t('Any start'), manual: t('By hand'), ci: t('From CI'), nightly: t('Nightly') };
const PAGE = 25;
const RECENT = 200;

/** The gates of the project: one row per agent, or all of them in time (canvas: Gates). */
export function GateRunsPage() {
  const [params, setParams] = useSearchParams();
  // The address of earlier versions.
  if (params.get('tab') === 'nightly') return <Navigate to="/checks" replace />;
  const time = params.get('view') === 'time' || params.get('tab') === 'ci';
  return (
    <Page>
      <PageHeader
        title={t('Gates')}
        actions={
          <>
          <Link to="/suites" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
            <ListChecks aria-hidden className="size-4" /> {t('Gate catalog')}
          </Link>
          <Segmented
            label={t('Gate views')}
            value={time ? 'time' : 'agent'}
            onChange={(value) => setParams(value === 'time' ? { view: 'time' } : {})}
            options={[
              { value: 'agent', label: t('By agent') },
              { value: 'time', label: t('Timeline') },
            ]}
          />
          </>
        }
      />
      {time ? <Timeline key={params.get('agent') ?? ''} agent={params.get('agent') ?? ''} trigger={params.get('tab') === 'ci' ? 'ci' : ''} /> : <ByAgent />}
    </Page>
  );
}

function NoGates() {
  return (
    <Card>
      <EmptyState title={t('No gate runs yet.')}>{t('Start a gate from the page of an agent version, from CI or with the evenbeam CLI.')}</EmptyState>
    </Card>
  );
}

function ByAgent() {
  const gates = useRecentGates(RECENT);
  const allProjects = useSelectedProject() === null;
  const [group, setGroup] = useState<GateGroup | 'all'>('all');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const all = useMemo(() => AgentGates.group(gates.data ?? []), [gates.data]);
  if (gates.error) return <ErrorState error={gates.error} />;
  if (gates.isPending) return <Spinner />;
  if (all.length === 0) return <NoGates />;
  const found = all.filter((agent) => agent.key.toLowerCase().includes(search.trim().toLowerCase()));
  const count = (wanted: GateGroup) => found.filter((agent) => agent.state === wanted).length;
  const shown = found.filter((agent) => group === 'all' || agent.state === group);
  const filter = (change: () => void) => {
    change();
    setOffset(0);
  };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Chips
          label={t('State')}
          value={group}
          onChange={(value) => filter(() => setGroup(value))}
          options={[
            { value: 'all', label: t('All {0}', found.length) },
            { value: 'look', label: t('To look at {0}', count('look')) },
            { value: 'running', label: t('Running {0}', count('running')) },
            { value: 'passed', label: t('Passed {0}', count('passed')) },
          ]}
        />
        <SearchBox label={t('Find an agent')} value={search} onChange={(text) => filter(() => setSearch(text))} />
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-ink-muted">{t('No agent matches the filter.')}</p>
      ) : (
        <Card className="overflow-hidden">
          <GatesOfAgents agents={shown.slice(offset, offset + PAGE)} showProject={allProjects} />
        </Card>
      )}
      <Pager offset={offset} limit={PAGE} total={shown.length} onChange={setOffset} />
    </>
  );
}

function Timeline({ agent: first, trigger: start }: { agent: string; trigger: Trigger }) {
  const [verdict, setVerdict] = useState('');
  const [trigger, setTrigger] = useState<Trigger>(start);
  const [agent, setAgent] = useState(first);
  const [offset, setOffset] = useState(0);
  const allProjects = useSelectedProject() === null;
  const wanted = useDebounced(agent.trim(), 300);
  const gates = useGatePage({ trigger: trigger || null, verdict, agent: wanted, offset, limit: PAGE });
  if (gates.error) return <ErrorState error={gates.error} />;
  if (gates.isPending) return <Spinner />;
  const { gates: shown, total } = gates.data;
  if (total === 0 && !verdict && !wanted && !trigger) return <NoGates />;
  const filter = (change: () => void) => {
    change();
    setOffset(0);
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SearchBox label={t('Find an agent')} value={agent} onChange={(text) => filter(() => setAgent(text))} />
        <Chips
          label={t('Verdict')}
          value={verdict}
          onChange={(value) => filter(() => setVerdict(value))}
          options={VERDICTS.map((value) => ({ value, label: value === '' ? t('All') : t(value === 'running' ? 'RUNNING' : value.replaceAll('_', ' ')) }))}
        />
        <Chips label={t('Started by')} value={trigger} onChange={(value) => filter(() => setTrigger(value))} options={TRIGGERS.map((value) => ({ value, label: TRIGGER_LABEL[value] }))} />
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-ink-muted">{t('No gate run matches the filter.')}</p>
      ) : (
        <Card className="overflow-hidden">
          <GatesInTime gates={shown} showProject={allProjects} />
        </Card>
      )}
      <Pager offset={offset} limit={PAGE} total={total} onChange={setOffset} />
    </>
  );
}
