import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { GateRun } from '../api/types';
import { GateVerdict } from '../components/release';
import { EmptyState, Pager, Table, Td, Th } from '../components/ui';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import { AgentRelease } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { formatAgo, formatSeconds } from '../lib/format';
import { Change } from './Change';

const PAGE = 15;

/** Every gate of one agent, of all its versions, the newest first (canvas: Agent, Gates). */
export function GatesTable({ gates }: { gates: GateRun[] }) {
  const navigate = useNavigate();
  const [offset, setOffset] = useState(0);
  const sorted = [...gates].sort((a, b) => b.id - a.id);
  const start = AccuracyScale.start(sorted.map((gate) => AgentRelease.rateOf(gate.summary)));
  if (sorted.length === 0) return <EmptyState title={t('No gate runs yet.')} />;
  return (
    <>
      <Table aria-label={t('Gates of every version')}>
        <thead>
          <tr>
            <Th className="pl-[18px]">{t('Gate')}</Th>
            <Th>{t('Version')}</Th>
            <Th className="w-[28%]">{t('Accuracy, interval and limit')}</Th>
            <Th>{t('Against')}</Th>
            <Th>p95</Th>
            <Th>{t('Result')}</Th>
            <Th>{t('Started by')}</Th>
          </tr>
        </thead>
        <tbody>
          {sorted.slice(offset, offset + PAGE).map((gate) => (
            <tr key={gate.id} className="cursor-pointer transition-colors hover:bg-raised/40" onClick={(event) => !(event.target as HTMLElement).closest('a') && navigate(`/gates/${gate.id}`)}>
              <Td className="pl-[18px]">
                <Link to={`/gates/${gate.id}`} className="font-mono text-strong hover:underline">
                  #{gate.id}
                </Link>
              </Td>
              <Td className="font-semibold text-strong">v{gate.version.split('@v')[1]}</Td>
              <Td className="pr-5">
                <Accuracy rate={AgentRelease.rateOf(gate.summary)} start={start} none={gate.verdict ? t('no rate') : t('it runs')} />
              </Td>
              <Td className="whitespace-nowrap">{againstOf(gate)}</Td>
              <Td className="font-mono whitespace-nowrap">{gate.summary?.latency ? formatSeconds(gate.summary.latency.p95) : '–'}</Td>
              <Td>
                <GateVerdict gate={gate} />
              </Td>
              <Td className="whitespace-nowrap text-ink-muted">
                {gate.created_by ?? t('schedule')}, {formatAgo(gate.created_at)}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {sorted.length > PAGE && (
        <div className="px-[18px] py-2.5">
          <Pager offset={offset} limit={PAGE} total={sorted.length} onChange={setOffset} />
        </div>
      )}
    </>
  );
}

/** "v1, -29 points" */
function againstOf(gate: GateRun): string {
  if (!gate.baseline) return t('nothing');
  const version = gate.baseline.split('@')[1] ?? gate.baseline;
  const difference = gate.summary?.checks.find((check) => check.kind === 'paired')?.difference;
  return difference === null || difference === undefined ? version : `${version}, ${Change.points(Math.round(difference * 100))}`;
}
