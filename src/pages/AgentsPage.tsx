import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { AgentCard } from '../agent/AgentCard';
import { useAgents, useFleet, useOpenWork } from '../api/queries';
import type { Agent, AgentType } from '../api/types';
import { Button, Card, Chips, EmptyState, ErrorState, PageHeader, Pager, SearchBox, Select, Spinner } from '../components/ui';
import { AgentRelease } from '../fleet/AgentRelease';
import { ReleaseStep } from '../fleet/ReleaseStep';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { useSelectedProject, useWritableProjects } from '../projects/ProjectContext';
import { RegisterAgent } from './AgentForms';

const PAGE = 24;
type Order = 'work' | 'name' | 'newest';

/** All agents as cards, the ones that need you first (canvas: Agents). */
export function AgentsPage() {
  const { data: agents = [], isPending, error } = useAgents();
  const releases = AgentRelease.fromFleet(useFleet().data ?? []);
  const work = useOpenWork().data ?? [];
  const writable = useWritableProjects('agent.create');
  const showProject = useSelectedProject() === null;
  const [search, setSearch] = useState('');
  const [type, setType] = useState<AgentType | 'all'>('all');
  const [order, setOrder] = useState<Order>('work');
  const [offset, setOffset] = useState(0);
  const [params, setParams] = useSearchParams();
  // The Try page opens the form with its model.
  const adding = writable.length > 0 && (params.has('new') || params.has('model'));
  const add = (
    <Button variant="primary" onClick={() => setParams({ new: '1' })}>
      <Plus aria-hidden className="size-4" /> {t('New agent')}
    </Button>
  );
  const keyOf = (agent: Agent) => `${agent.project}/${agent.slug}`;
  const byKey = new Map(releases.map((release) => [release.key, release]));
  const places = new Map(ReleaseStep.byWork(releases).map((release, index) => [release.key, index]));
  const place = (agent: Agent) => places.get(keyOf(agent)) ?? releases.length;
  const sorters: Record<Order, (a: Agent, b: Agent) => number> = {
    work: (a, b) => place(a) - place(b) || a.slug.localeCompare(b.slug),
    name: (a, b) => a.slug.localeCompare(b.slug),
    newest: (a, b) => (byKey.get(keyOf(b))?.newest.gate?.created_at ?? '').localeCompare(byKey.get(keyOf(a))?.newest.gate?.created_at ?? ''),
  };
  const wanted = search.trim().toLowerCase();
  const found = agents.filter((agent) => [keyOf(agent), agent.type, agent.owner, agent.description].join(' ').toLowerCase().includes(wanted));
  const shown = found.filter((agent) => type === 'all' || agent.type === type).sort(sorters[order]);
  const types = [...new Set(agents.map((agent) => agent.type))].sort();
  const filter = (change: () => void) => {
    change();
    setOffset(0);
  };

  return (
    <Page>
      <PageHeader title={t('Agents')} actions={writable.length > 0 && agents.length > 0 && add} />
      {adding && <RegisterAgent key={writable[0].slug} projects={writable} onClose={() => setParams({}, { replace: true })} />}
      {error ? (
        <ErrorState error={error} />
      ) : isPending ? (
        <Spinner />
      ) : agents.length === 0 ? (
        <Card>
          <EmptyState title={t('No agents yet.')}>
            {writable.length ? t('An agent is a model with a prompt and a name. Start with the first one.') : t('Ask a lead of the team to register an agent.')}
            {writable.length > 0 && <span className="mt-4 flex justify-center">{add}</span>}
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <SearchBox label={t('Find an agent')} value={search} onChange={(text) => filter(() => setSearch(text))} />
            {types.length > 1 && (
              <Chips
                label={t('Type')}
                value={type}
                onChange={(value) => filter(() => setType(value))}
                options={[{ value: 'all', label: t('All {0}', found.length) }, ...types.map((value) => ({ value, label: t(value) }))]}
              />
            )}
            <label className="ml-auto flex items-center gap-2 text-[13px] text-ink-muted">
              {t('Sort')}
              <Select label={t('Sort')} value={order} onChange={(event) => filter(() => setOrder(event.target.value as Order))} className="h-9 rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink">
                <option value="work">{t('Needs you first')}</option>
                <option value="newest">{t('Newest gate first')}</option>
                <option value="name">{t('By name')}</option>
              </Select>
            </label>
          </div>
          {shown.length === 0 && <p className="text-sm text-ink-muted">{t('No agent matches the search.')}</p>}
          <ul aria-label={t('Agents')} className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {shown.slice(offset, offset + PAGE).map((agent) => (
              <li key={keyOf(agent)}>
                <AgentCard agent={agent} release={byKey.get(keyOf(agent))} work={work.find((item) => item.agent === keyOf(agent))} showProject={showProject} />
              </li>
            ))}
          </ul>
          <Pager offset={offset} limit={PAGE} total={shown.length} onChange={setOffset} />
        </>
      )}
    </Page>
  );
}
