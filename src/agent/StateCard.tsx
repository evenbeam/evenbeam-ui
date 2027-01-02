import { ArrowRight, Check, FlaskConical, Plus, RotateCcw } from 'lucide-react';
import { Link } from 'react-router';
import { useGateSettings } from '../api/queries';
import type { Agent, GateRun, Stage, Version } from '../api/types';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, Mono, StageBadge } from '../components/ui';
import { GateVerdict } from '../components/release';
import { AgentRelease } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { formatAgo, formatDay, formatPercent } from '../lib/format';
import { cn } from '../lib/utils';
import { STAGE_MOVES } from './moves';
import { NextStep } from './NextStep';
import { OwnQuestions } from './OwnQuestions';
import { StepBar, type BarStep } from './StepBar';

interface StateCardProps {
  agent: Agent;
  version: Version;
  production: Version | undefined;
  /** When the first version came. */
  started: string;
  /** The newest gate run of the version, if any. */
  gate: GateRun | undefined;
  onMove: (to: Stage) => void;
  onGate: () => void;
  onNewVersion: () => void;
}

/** Where the version stands, the one next step, and the way to live (canvas: Agent). */
export function StateCard({ agent, version, production, started, gate, onMove, onGate, onNewVersion }: StateCardProps) {
  const access = useAccess();
  const settings = useGateSettings(agent.project, agent.slug);
  const can = (permission: string) => access?.canIn(permission, agent.team, agent.project) ?? false;
  const next = NextStep.of({ version, production, gate, can, questions: settings.data && OwnQuestions.of(settings.data) });
  const { action } = next;
  const others = STAGE_MOVES[version.stage].filter((move) => can(move.permission) && !(action?.kind === 'move' && action.to === move.to));
  const main = cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary);
  return (
    <Card role="region" aria-label={t('State')} className="flex flex-col gap-4 px-5 py-[18px]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <Mono className="text-strong">{version.ref}</Mono>
        <StageBadge stage={version.stage} />
        {gate && (
          <Link to={`/gates/${gate.id}`} className="flex items-center gap-2.5 text-[13px] text-ink-muted hover:text-ink">
            <GateVerdict gate={gate} /> {t('gate #{0}', gate.id)} · {formatAgo(gate.created_at)}
          </Link>
        )}
        <span role="status" className={cn('min-w-40 flex-1 text-[13px] text-ink-soft', version.last_gate === 'PASS' && action && 'sr-only')}>
          {next.text}
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {others.map((move) => (
            <Button key={move.to} variant={move.to === 'retired' ? 'ghost' : 'secondary'} onClick={() => onMove(move.to)}>
              {move.label}
            </Button>
          ))}
          {action?.kind === 'open' && (
            <Link to={`/gates/${action.gate}`} className={main}>
              {next.label} <ArrowRight aria-hidden className="size-4" />
            </Link>
          )}
          {action?.kind === 'gate' && (
            <Button variant="primary" onClick={onGate}>
              <FlaskConical aria-hidden className="size-4" /> {next.label}
            </Button>
          )}
          {action?.kind === 'questions' && (
            <Link to={`/agents/${agent.project}/${agent.slug}?v=${version.number}&tab=datasets`} className={main}>
              <Plus aria-hidden className="size-4" /> {next.label}
            </Link>
          )}
          {action?.kind === 'version' && (
            <Button variant="primary" onClick={onNewVersion}>
              <Plus aria-hidden className="size-4" /> {next.label}
            </Button>
          )}
          {action?.kind === 'move' && (
            <Button variant="primary" onClick={() => onMove(action.to)}>
              {version.stage === 'retired' ? <RotateCcw aria-hidden className="size-4" /> : <Check aria-hidden className="size-4" />} {next.label}
            </Button>
          )}
        </span>
      </div>
      <StepBar label={t('Release flow')} steps={stepsOf({ version, started, gate, forYou: action?.kind === 'move' })} />
    </Card>
  );
}

function stepsOf({ version, started, gate, forYou }: { version: Version; started: string; gate: GateRun | undefined; forYou: boolean }): BarStep[] {
  const candidate = version.stage === 'candidate' || version.stage === 'production';
  const rate = AgentRelease.rateOf(gate?.summary);
  const moved = version.decision && version.decision.stage === version.stage ? formatAgo(version.decision.at) : undefined;
  const failed = version.last_gate === 'FAIL' || version.last_gate === 'ERROR';
  const steps: (Omit<BarStep, 'tone'> & { done: boolean })[] = [
    { name: t('Register'), note: formatDay(started), done: true },
    { name: t('Version'), note: `v${version.number}`, done: true },
    { name: t('Gate'), note: gate && !gate.verdict ? t('runs') : rate && formatPercent(rate.rate.proportion, 0), done: version.last_gate === 'PASS' },
    { name: t('Candidate'), note: version.stage === 'candidate' ? moved : undefined, done: candidate },
    { name: t('Production'), note: version.stage === 'production' ? moved : undefined, done: version.stage === 'production' },
  ];
  const now = steps.findIndex((step) => !step.done);
  return steps.map(({ name, note, done }, index) => {
    if (done) return { name, note, tone: 'done' };
    if (index !== now || version.stage === 'retired') return { name, note, tone: 'open' };
    return { name, note: note ?? (forYou ? t('waits for you') : undefined), tone: failed ? 'bad' : 'now' };
  });
}
