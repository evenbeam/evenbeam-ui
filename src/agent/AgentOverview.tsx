import { Link } from 'react-router';
import { useAgent, useVersionGates, useVersions } from '../api/queries';
import type { Agent, GateRun, Version } from '../api/types';
import { useAccess } from '../auth/session';
import { Card, CardHeader, EmptyState, ErrorState, Modal, Mono, Spinner } from '../components/ui';
import { FlowDraft } from '../flow/FlowDraft';
import { FlowGraph } from '../flow/FlowGraph';
import { LiveCards } from '../flow/LiveAddress';
import { t } from '../i18n';
import { formatDate } from '../lib/format';
import { DecisionCard } from './DecisionCard';
import { LatestGate } from './LatestGate';
import { SpecDiff } from './SpecDiff';

interface AgentOverviewProps {
  project: string;
  agent: string;
  /** Without a number: the live version, else the newest. */
  number?: number;
  onClose: () => void;
}

/** One agent at a glance, over the page that asked for it. */
export function AgentOverview({ project, agent, number, onClose }: AgentOverviewProps) {
  const record = useAgent(project, agent);
  const versions = useVersions(project, agent);
  const list = [...(versions.data ?? [])].sort((a, b) => b.number - a.number);
  const production = list.find((version) => version.stage === 'production');
  const version = list.find((item) => item.number === number) ?? production ?? list[0];
  const gates = useVersionGates(project, agent, version?.number ?? null);
  const error = record.error ?? versions.error;
  return (
    <Modal size="xl" title={version ? t('{0} v{1} at a glance', agent, version.number) : agent} onClose={onClose}>
      {error ? (
        <ErrorState error={error} />
      ) : !record.data || !versions.data ? (
        <Spinner />
      ) : version ? (
        <Overview agent={record.data} version={version} production={production} gate={gates.data?.find((gate) => gate.own_data !== false)} />
      ) : (
        <EmptyState title={t('No versions yet.')} />
      )}
    </Modal>
  );
}

function Overview({ agent, version, production, gate }: { agent: Agent; version: Version; production: Version | undefined; gate: GateRun | undefined }) {
  const access = useAccess();
  const flow = FlowDraft.ofSpec(version.spec);
  const canChange = (access?.canIn('version.create', agent.team, agent.project) && access.canIn('gate.run', agent.team, agent.project)) ?? false;
  return (
    <div className="flex flex-col gap-4">
      {agent.type !== 'code' && (
        <Card>
          <CardHeader title={t('From the question to the answer')} note={flow.steps.length > 1 ? t('{0} steps', flow.steps.length) : undefined} />
          <div className="border-t border-line p-[18px]">
            <FlowGraph flow={flow} project={agent.project} />
          </div>
        </Card>
      )}
      {production && agent.type !== 'code' && <LiveCards agent={agent} production={production} />}
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader
            title={production && production.number !== version.number ? t('v{0} vs production v{1}', version.number, production.number) : `v${version.number}`}
            actions={
              canChange && (
                <Link to={`/agents/${agent.project}/${agent.slug}/model`} className="text-[13px] text-link hover:underline">
                  {t('Change the model')}
                </Link>
              )
            }
          />
          <SpecDiff version={version} production={production} />
          <p className="px-5 py-3 text-xs text-ink-muted">
            {t('Created {0} by {1} · content hash', formatDate(version.created_at), version.created_by ?? t('unknown'))} <Mono>{version.content_hash.slice(0, 12)}</Mono>
          </p>
        </Card>
        <div className="flex flex-col gap-4">
          <LatestGate gate={gate} />
          <DecisionCard version={version.decision ? version : (production ?? version)} />
        </div>
      </div>
    </div>
  );
}
