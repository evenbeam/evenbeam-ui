import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useAgents, useFleet, useNight, useNights } from '../api/queries';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, Chips, EmptyState, ErrorState, PageHeader, Pager, SearchBox, Spinner } from '../components/ui';
import { AgentRelease } from '../fleet/AgentRelease';
import { FleetTable } from '../fleet/FleetTable';
import { GateDays } from '../fleet/GateDays';
import { HappeningsCard } from '../fleet/HappeningsCard';
import { NightResults } from '../fleet/NightResults';
import { ReleaseStep } from '../fleet/ReleaseStep';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { SetupProgress } from '../onboarding/SetupProgress';
import { useSelectedProject, useWritableProjects } from '../projects/ProjectContext';

const PAGE = 25;
/** Up to this many agents fit on one screen: no search box. */
const SMALL = 10;
type Filter = 'all' | 'waiting' | 'live';

/** The agents of the project as a table, the worst first (canvas: Fleet). */
export function FleetPage() {
  const fleet = useFleet();
  const records = useAgents();
  const nights = useNights();
  const night = useNight(nights.data?.[0]?.id ?? null);
  const project = useSelectedProject();
  const allProjects = project === null;
  const writable = useWritableProjects('agent.create');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const agents = AgentRelease.fromFleet(fleet.data ?? []);
  const known = new Set(agents.map((agent) => agent.key));
  const empty = (records.data ?? []).filter((agent) => !known.has(`${agent.project}/${agent.slug}`)).length;
  const wanted = search.trim().toLowerCase();
  const found = agents.filter((agent) => agent.key.toLowerCase().includes(wanted));
  const waiting = found.filter((agent) => ReleaseStep.of(agent).waits);
  const live = found.filter((agent) => agent.head.stage === 'production');
  const shown = { all: found, waiting, live }[filter];
  const owners = new Map((records.data ?? []).flatMap((agent) => (agent.owner ? [[`${agent.project}/${agent.slug}`, agent.owner] as const] : [])));
  const filtered = (change: () => void) => {
    change();
    setOffset(0);
  };

  return (
    <Page>
      <PageHeader
        title={t('Fleet')}
        actions={
          <>
            <SetupProgress />
            {writable.length > 0 && (
              <Link to="/agents" data-tour="register" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
                <Plus aria-hidden className="size-4" /> {t('Register agent')}
              </Link>
            )}
          </>
        }
      />
      {fleet.error ? (
        <ErrorState error={fleet.error} />
      ) : fleet.isPending ? (
        <Spinner />
      ) : agents.length === 0 ? (
        <Card>
          <EmptyState title={t('No agents yet.')}>
            {t('Next step:')} <Link to="/agents" className="text-link hover:underline">{t('register an agent')}</Link> {t('in this project and push a version.')}
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Chips
              label={t('Show agents')}
              value={filter}
              onChange={(value) => filtered(() => setFilter(value))}
              options={[
                { value: 'all', label: t('All {0}', found.length) },
                { value: 'waiting', label: t('Waiting for you {0}', waiting.length) },
                { value: 'live', label: t('Live {0}', live.length) },
              ]}
            />
            {empty > 0 && (
              <Link to="/agents" className="text-[13px] text-link hover:underline">
                {t('{0} more without a version', empty)}
              </Link>
            )}
            <span className="flex-1" />
            {agents.length > SMALL && <SearchBox label={t('Find an agent')} value={search} onChange={(text) => filtered(() => setSearch(text))} />}
          </div>
          {shown.length === 0 ? (
            <p className="text-sm text-ink-muted">{t('No agent matches the filter.')}</p>
          ) : (
            <Card className="overflow-hidden">
              <FleetTable agents={ReleaseStep.byWork(shown).slice(offset, offset + PAGE)} owners={owners} night={new NightResults(night.data)} showProject={allProjects} />
            </Card>
          )}
          <Pager offset={offset} limit={PAGE} total={shown.length} onChange={setOffset} />
          <div className={cn('grid items-stretch gap-3.5', !allProjects && 'lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]')}>
            <GateDays showProject={allProjects} />
            {project !== null && <HappeningsCard project={project} />}
          </div>
        </>
      )}
    </Page>
  );
}
