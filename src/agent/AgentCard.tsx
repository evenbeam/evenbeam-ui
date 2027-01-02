import { Link } from 'react-router';
import type { Agent } from '../api/types';
import { StateChip } from '../components/ui';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import type { AgentRelease } from '../fleet/AgentRelease';
import { ReleaseStep } from '../fleet/ReleaseStep';
import { t } from '../i18n';
import { Initials } from './Initials';
import type { OpenWork } from './OpenWork';

interface AgentCardProps {
  agent: Agent;
  /** Undefined: it has no version yet. */
  release: AgentRelease | undefined;
  /** What works on it now. */
  work: OpenWork | undefined;
  showProject: boolean;
}

/** One agent: what it does, how good it is and where it stands (canvas: Agents). */
export function AgentCard({ agent, release, work, showProject }: AgentCardProps) {
  const step = release && ReleaseStep.of(release);
  const state = work ? work.state : step ? { tone: step.tone, text: step.word } : { tone: 'none' as const, text: t('NO VERSION') };
  return (
    <Link
      to={`/agents/${agent.project}/${agent.slug}`}
      className="eb-enter flex h-full flex-col gap-3 rounded-2xl border border-line bg-surface px-[18px] py-4 backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg"
    >
      <span className="flex items-center gap-3">
        <Initials name={agent.slug} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold text-strong" title={`${agent.project}/${agent.slug}`}>
            {agent.slug}
          </span>
          <span className="truncate text-xs text-ink-muted">{[showProject && agent.project, t(agent.type)].filter(Boolean).join(' · ')}</span>
        </span>
        <StateChip tone={state.tone}>{state.text}</StateChip>
      </span>
      <span className="line-clamp-2 min-h-5 text-[13px] text-ink-soft">{work ? `${work.title} · ${work.progress}` : agent.description}</span>
      <span className="mt-auto block min-h-10">
        <Accuracy rate={release?.measuredRate} start={AccuracyScale.start([release?.measuredRate])} none={release ? undefined : t('no version yet')} />
      </span>
      <span className="flex items-center gap-2 border-t border-line pt-3 text-xs text-ink-muted">
        {t('Live')} <b className="font-semibold text-strong">{agent.production ? `v${agent.production}` : t('none')}</b>
        {release?.measuredRate && (
          <>
            {t('Result of')} <b className="font-semibold text-strong">v{release.measured.number}</b>
          </>
        )}
        <span className="ml-auto truncate">{agent.owner}</span>
      </span>
    </Link>
  );
}
