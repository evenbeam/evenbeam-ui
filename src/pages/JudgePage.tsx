import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAgent, useGateSettings } from '../api/queries';
import { useJudgeSamples } from '../api/suites';
import type { Agent, GateSettingsView } from '../api/types';
import { useAccess } from '../auth/session';
import { Card, EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui';
import { t } from '../i18n';
import { JudgeForm } from '../judge/JudgeForm';
import { JudgeInUse } from '../judge/JudgeInUse';
import { Page } from '../layout/AppShell';

/** The judge of an agent: the one in the gate, or the steps to choose and prove one. */
export function JudgePage() {
  const { project = '', agent = '' } = useParams();
  const record = useAgent(project, agent);
  const settings = useGateSettings(project, agent);
  const error = record.error ?? settings.error;
  return (
    <Page>
      <PageHeader
        crumb={
          <>
            <Link to="/agents" className="hover:text-ink">
              {t('Agents')}
            </Link>{' '}
            /{' '}
            <Link to={`/agents/${project}/${agent}`} className="hover:text-ink">
              {agent}
            </Link>{' '}
            /{' '}
            <Link to={`/agents/${project}/${agent}?tab=settings`} className="hover:text-ink">
              {t('Settings')}
            </Link>{' '}
            / <span className="text-ink">{t('Judge')}</span>
          </>
        }
        title={t('Judge')}
      />
      {error ? <ErrorState error={error} /> : record.data && settings.data ? <JudgeView key={`${project}/${agent}`} agent={record.data} view={settings.data} /> : <Spinner />}
    </Page>
  );
}

function JudgeView({ agent, view }: { agent: Agent; view: GateSettingsView }) {
  const inUse = Boolean(view.settings.judge ?? view.suite_judge);
  const canEdit = useAccess()?.canIn('agent.update', agent.team, agent.project) ?? false;
  const samples = useJudgeSamples(agent.project, agent.slug);
  const [choosing, setChoosing] = useState(false);
  if (inUse && !choosing) return <JudgeInUse agent={agent} view={view} canEdit={canEdit} onChange={() => setChoosing(true)} />;
  if (samples.error) return <ErrorState error={samples.error} />;
  if (samples.isPending) return <Spinner />;
  if (!canEdit || samples.data.samples.length === 0)
    return (
      <Card>
        {canEdit ? (
          <EmptyState title={t('No answers yet.')}>{t('Run a gate for this agent first. Its answers come here.')}</EmptyState>
        ) : (
          <EmptyState title={t('NO JUDGE')}>{t('The gate compares words only. A judge reads free text and says if the answer is good.')}</EmptyState>
        )}
      </Card>
    );
  return <JudgeForm agent={agent} view={view} from={samples.data} onDone={() => setChoosing(false)} onCancel={inUse ? () => setChoosing(false) : undefined} />;
}
