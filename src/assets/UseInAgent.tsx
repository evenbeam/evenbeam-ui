import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router';
import { OwnQuestions } from '../agent/OwnQuestions';
import { useAgents, useGateSettings, useSaveGateSettings } from '../api/queries';
import type { Agent, AssetDetail } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, useToast } from '../components/ui';
import { t } from '../i18n';

const SHOWN = 3;

/** After an upload: gives the questions to an agent of the project that has none, and goes to it. */
export function UseInAgent({ asset }: { asset: AssetDetail }) {
  const access = useAccess();
  const agents = (useAgents().data ?? []).filter((agent) => agent.project === asset.project && access?.canIn('agent.update', agent.team ?? null, agent.project));
  return agents.slice(0, SHOWN).map((agent) => <Offer key={agent.slug} agent={agent} dataset={asset.name} />);
}

function Offer({ agent, dataset }: { agent: Agent; dataset: string }) {
  const toast = useToast();
  const navigate = useNavigate();
  const settings = useGateSettings(agent.project, agent.slug).data;
  const save = useSaveGateSettings(agent.project, agent.slug);
  if (!settings || !OwnQuestions.of(settings).none) return null;
  const use = () =>
    save.mutate(
      { ...settings.settings, dataset, dataset_version_id: null },
      {
        onSuccess: () => {
          toast(t('The gates of {0} ask {1} now.', agent.slug, dataset), 'success');
          void navigate(`/agents/${agent.project}/${agent.slug}`);
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <Button size="sm" variant="primary" onClick={use} busy={save.isPending}>
      {t('Use in {0}', agent.slug)} <ArrowRight aria-hidden className="size-4" />
    </Button>
  );
}
