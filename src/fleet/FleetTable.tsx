import { Link, useNavigate } from 'react-router';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, StateChip, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { formatAgo, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { Accuracy, AccuracyScale } from './Accuracy';
import type { AgentRelease } from './AgentRelease';
import type { NightResults } from './NightResults';
import { ReleaseStep, STEPS, type StepLook } from './ReleaseStep';

interface FleetTableProps {
  agents: AgentRelease[];
  owners: Map<string, string>;
  night: NightResults;
  showProject: boolean;
}

/** One line per agent. The caller gives the order; only the first open work has the amber button. */
export function FleetTable({ agents, owners, night, showProject }: FleetTableProps) {
  const first = agents.find((agent) => ReleaseStep.of(agent).waits);
  const start = AccuracyScale.start(agents.map((agent) => agent.measuredRate));
  return (
    <Table aria-label={t('Agents')}>
      <thead>
        <tr>
          <Th className="pl-[18px]">{t('Agent')}</Th>
          <Th>{t('Live')}</Th>
          <Th>{t('Newest')}</Th>
          <Th className="w-[24%]">{t('Accuracy, interval and limit')}</Th>
          <Th>p95</Th>
          <Th>{t('Nightly')}</Th>
          <Th>{t('Where it is')}</Th>
          <Th>
            <span className="sr-only">{t('Next')}</span>
          </Th>
        </tr>
      </thead>
      <tbody>
        {agents.map((agent) => (
          <FleetRow key={agent.key} agent={agent} owner={owners.get(agent.key)} night={night} start={start} showProject={showProject} first={agent === first} />
        ))}
      </tbody>
    </Table>
  );
}

function FleetRow({ agent, owner, night, start, showProject, first }: { agent: AgentRelease; owner?: string; night: NightResults; start: number; showProject: boolean; first: boolean }) {
  const navigate = useNavigate();
  const { head, next, measured } = agent;
  const step = ReleaseStep.of(agent);
  const page = `/agents/${agent.key}`;
  const checked = night.of(head.ref);
  const latency = measured.gate?.summary?.latency;
  const about = [showProject && head.project, t(head.agent_type), owner].filter(Boolean).join(' · ');
  return (
    <tr className="cursor-pointer transition-colors hover:bg-raised/40" onClick={(event) => (event.target as HTMLElement).closest('a') === null && navigate(page)}>
      <Td className="py-2.5 pl-[18px]">
        <Link to={page} className="font-semibold text-strong hover:underline">
          {head.agent}
        </Link>
        <span className="block text-xs text-ink-muted">{about}</span>
      </Td>
      <Td className="font-semibold text-strong">{head.stage === 'production' ? `v${head.number}` : '–'}</Td>
      <Td className="whitespace-nowrap">
        <span className="font-semibold text-strong">v{next.number}</span>
        {next.gate && <span className="ml-1.5 text-xs text-ink-muted">{formatAgo(next.gate.created_at)}</span>}
      </Td>
      <Td className="pr-5">
        <Accuracy rate={agent.measuredRate} start={start} none={next.gate ? t('no rate') : t('no gate yet')} />
      </Td>
      <Td className="font-mono whitespace-nowrap">{latency ? formatSeconds(latency.p95) : '–'}</Td>
      <Td className={cn('whitespace-nowrap', checked?.bad && 'text-fail')}>{checked?.text ?? '–'}</Td>
      <Td>
        <span className="flex flex-col items-start gap-1.5">
          <StateChip tone={step.tone}>{step.word}</StateChip>
          <StepLine looks={step.looks} />
        </span>
      </Td>
      <Td className="pr-[18px]">
        <Link to={step.to} aria-label={`${step.action}: ${head.agent}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, first ? BUTTON_VARIANTS.primary : BUTTON_VARIANTS.secondary)}>
          {step.action}
        </Link>
      </Td>
    </tr>
  );
}

const LOOKS: Record<StepLook, string> = { done: 'bg-pass-bar', now: 'bg-primary-500', bad: 'bg-fail-bar', open: 'bg-line-strong' };

/** The five steps to live as five short lines. */
function StepLine({ looks }: { looks: StepLook[] }) {
  const at = looks.findIndex((look) => look !== 'done');
  const label = at === -1 ? t('live, every step done') : t('at step {0} of {1}: {2}', at + 1, looks.length, STEPS[at]);
  return (
    <span role="img" aria-label={label} title={STEPS.join(' · ')} className="flex gap-1">
      {looks.map((look, index) => (
        <span key={STEPS[index]} className={cn('h-1 w-[21px] rounded-sm', LOOKS[look])} />
      ))}
    </span>
  );
}
