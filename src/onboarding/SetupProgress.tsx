import { Link } from 'react-router';
import { useAgents, useFleet, useGateSettings, useRecentGates } from '../api/queries';
import { t } from '../i18n';

interface Step {
  title: string;
  to: string;
  done: boolean;
}

/** The first five steps of a release, each ticked from real data; null while loading. */
function useSetupSteps(): Step[] | null {
  const agents = useAgents();
  const fleet = useFleet();
  const gates = useRecentGates(50);
  const firstAgent = agents.data?.[0];
  const settings = useGateSettings(firstAgent?.project ?? '', firstAgent?.slug ?? '', Boolean(firstAgent));
  if (agents.isPending || fleet.isPending || gates.isPending || (firstAgent && settings.isPending)) return null;

  const page = firstAgent ? `/agents/${firstAgent.project}/${firstAgent.slug}` : '/agents';
  const steps: Step[] = [
    { title: t('Register an agent'), to: page, done: Boolean(firstAgent) },
    { title: t('Push a version'), to: page, done: (fleet.data?.length ?? 0) > 0 },
    { title: t('Add your questions'), to: firstAgent ? `${page}?tab=datasets` : '/datasets/new', done: Boolean(settings.data?.dataset) },
    { title: t('Run a release gate'), to: firstAgent ? `${page}?tab=gates` : '/gates', done: (gates.data ?? []).some((gate) => agents.data?.some((agent) => gate.version.startsWith(`${agent.project}/${agent.slug}@`))) },
    { title: t('Promote to production'), to: page, done: (fleet.data ?? []).some((entry) => entry.stage === 'production') },
  ];
  return steps;
}

/** "Setup 3 of 5 · next: run a gate" in the Fleet header (canvas: Fleet). */
export function SetupProgress() {
  const steps = useSetupSteps();
  if (!steps) return null;
  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);
  if (!next) return null;
  return (
    <span className="text-xs text-ink-muted">
      {t('Setup {0} of {1}', done, steps.length)} ·{' '}
      <Link to={next.to} className="text-link hover:underline">
        {t('next: {0}', next.title.toLowerCase())}
      </Link>
    </span>
  );
}
