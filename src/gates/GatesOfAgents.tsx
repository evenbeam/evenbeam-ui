import { Link, useNavigate } from 'react-router';
import { useRun } from '../api/queries';
import type { GateRun } from '../api/types';
import { GateVerdict } from '../components/release';
import { Progress, StateChip, Table, Td, Th } from '../components/ui';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import { AgentRelease } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { formatAgo, suiteName } from '../lib/format';
import { cn } from '../lib/utils';
import { RunStory } from '../studio/RunStory';
import type { AgentGates } from './AgentGates';
import { GateProgress } from './GateProgress';

const TREND = 12;
const BAR: Record<string, string> = { PASS: 'h-6 bg-pass-bar', FAIL: 'h-3 bg-fail-bar', ERROR: 'h-3 bg-fail-bar', RUNNING: 'h-4 bg-primary-500' };

/** The newest gate of each agent with its last ones as bars (canvas: Gates). */
export function GatesOfAgents({ agents, showProject }: { agents: AgentGates[]; showProject: boolean }) {
  return (
    <GateTable
      label={t('Agents')}
      rows={agents.map((agent) => ({ gate: agent.newest, name: showProject ? agent.key : agent.name, trend: agent.trend(TREND) }))}
      last={t('Last gates')}
    />
  );
}

/** Gates one after another, the newest first. */
export function GatesInTime({ gates, showProject }: { gates: GateRun[]; showProject: boolean }) {
  return <GateTable label={t('Gate runs')} rows={gates.map((gate) => ({ gate, name: gate.version.split('@')[0].split('/').slice(showProject ? 0 : 1).join('/') }))} />;
}

interface Row {
  gate: GateRun;
  name: string;
  trend?: GateRun[];
}

function GateTable({ label, rows, last }: { label: string; rows: Row[]; last?: string }) {
  const start = AccuracyScale.start(rows.map((row) => AgentRelease.rateOf(row.gate.summary)));
  return (
    <Table aria-label={label}>
      <thead>
        <tr>
          <Th className="pl-[18px]">{t('Version')}</Th>
          <Th>{t('Result')}</Th>
          <Th className="w-[34%]">{t('Accuracy, interval and limit')}</Th>
          {last && <Th>{last}</Th>}
          <Th>{t('Started')}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <GateRow key={row.gate.id} {...row} start={start} />
        ))}
      </tbody>
    </Table>
  );
}

function GateRow({ gate, name, trend, start }: Row & { start: number }) {
  const navigate = useNavigate();
  const number = gate.version.split('@v')[1];
  return (
    <tr className="cursor-pointer transition-colors hover:bg-raised/40" onClick={(event) => !(event.target as HTMLElement).closest('a') && navigate(`/gates/${gate.id}`)}>
      <Td className="py-2.5 pl-[18px]">
        <Link to={`/gates/${gate.id}`} className="font-semibold text-strong hover:underline">
          {name} v{number}
        </Link>
        <span className="block text-xs text-ink-muted">{[t('gate #{0}', gate.id), suiteName(gate.suite), gate.trigger !== 'manual' && t(gate.trigger)].filter(Boolean).join(' · ')}</span>
      </Td>
      {gate.verdict === null ? (
        <Running gate={gate} />
      ) : (
        <>
          <Td>
            <GateVerdict gate={gate} />
          </Td>
          <Td className="pr-6">
            <Accuracy rate={AgentRelease.rateOf(gate.summary)} start={start} none={t('no rate')} />
          </Td>
        </>
      )}
      {trend && (
        <Td>
          <span role="img" aria-label={trend.length === 1 ? t('last 1 gate of {0}', name) : t('last {0} gates of {1}', trend.length, name)} className="flex h-6 items-end gap-[3px]">
            {trend.map((item) => (
              <span key={item.id} title={`#${item.id} ${t((item.verdict ?? 'RUNNING').replaceAll('_', ' '))}`} className={cn('w-2 rounded-[3px]', (item.own_data !== false && BAR[item.verdict ?? 'RUNNING']) || 'h-3 border border-ink-muted')} />
            ))}
          </span>
        </Td>
      )}
      <Td className="whitespace-nowrap text-ink-muted">
        {gate.created_by ?? t('schedule')}, {formatAgo(gate.created_at)}
      </Td>
    </tr>
  );
}

/** How far a gate is that works now. */
function Running({ gate }: { gate: GateRun }) {
  const run = useRun(gate.run_id).data;
  const count = run && GateProgress.answers(run);
  const now = RunStory.now(run);
  return (
    <>
      <Td className="whitespace-nowrap">
        <StateChip tone={now.tone}>{now.text}</StateChip>
        {count && <span className="ml-2.5 text-xs text-ink-muted">{t('{0} of {1}', count.done, count.total)}</span>}
      </Td>
      <Td className="pr-6">
        <span className="flex flex-col gap-1.5">
          <Progress value={count ? count.done / count.total : 0} label={t('Answers')} tone={count ? 'amber' : 'run'} />
          <span className="text-xs text-ink-muted">{(run && count && GateProgress.leftText(run, count)) || now.line}</span>
        </span>
      </Td>
    </>
  );
}
