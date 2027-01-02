import { Link } from 'react-router';
import { useFleet, useNight, usePendingChanges, useVersionNights } from '../api/queries';
import { Card, CardHeader, StateChip, Table, Td, Th, type StateTone } from '../components/ui';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import { AgentRelease, type AgentState } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { NightStrip } from '../operate/NightStrip';
import { useSelectedProject } from '../projects/ProjectContext';

const STATES: Partial<Record<AgentState, { word: string; tone: StateTone }>> = {
  fails: { word: t('FAILS'), tone: 'bad' },
  unchecked: { word: t('NOT CHECKED'), tone: 'late' },
  close: { word: t('CLOSE'), tone: 'wait' },
  running: { word: t('RUNNING'), tone: 'wait' },
};
const OK = { word: t('OK'), tone: 'good' as const };

/** Each live version: how good its last proof is, and what the last check did (canvas: Operate, Checks). */
export function LiveVersionsCard({ night }: { night: number | null }) {
  const fleet = useFleet();
  const allProjects = useSelectedProject() === null;
  const report = useNight(night).data;
  const nights = useVersionNights().data ?? [];
  const pending = usePendingChanges().data ?? [];
  const live = AgentRelease.worstFirst(AgentRelease.fromFleet(fleet.data ?? []).filter((agent) => agent.head.stage === 'production'));
  const start = AccuracyScale.start(live.map((agent) => agent.rate));
  if (live.length === 0) return null;
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Live versions')} note={t('last 14 nights')} />
      <Table>
        <thead>
          <tr>
            <Th className="pl-[18px]">{t('Version')}</Th>
            <Th>{t('State')}</Th>
            <Th>{t('Last 14 nights')}</Th>
            <Th className="w-[24%]">{t('Accuracy')}</Th>
            <Th className="pr-[18px]">{t('Why')}</Th>
          </tr>
        </thead>
        <tbody>
          {live.map((agent) => {
            const { head } = agent;
            const state = STATES[agent.state] ?? OK;
            const why = report?.entries.find((entry) => entry.version === head.ref)?.reason;
            const tonight = pending.find((item) => item.version === head.ref);
            return (
              <tr key={agent.key}>
                <Td className="py-3 pl-[18px]">
                  <Link to={`/agents/${head.project}/${head.agent}`} title={head.ref} className="font-mono text-strong hover:underline">
                    {`${allProjects ? `${head.project}/` : ''}${head.agent}@v${head.number}`}
                  </Link>
                </Td>
                <Td>
                  <StateChip tone={state.tone}>{state.word}</StateChip>
                </Td>
                <Td>
                  <NightStrip nights={nights.find((item) => item.version === head.ref)?.nights ?? []} />
                </Td>
                <Td className="pr-5">
                  <Accuracy rate={agent.rate} start={start} none={head.gate ? t('no rate') : t('no gate yet')} />
                </Td>
                <Td className="pr-[18px] text-ink-muted">
                  {why ? t(why) : '–'}
                  {agent.state === 'unchecked' && agent.lastPassed && <span className="block text-xs text-late">{agent.lastPassed}</span>}
                  {tonight && <span className="block text-xs text-link">{tonight.changes === null ? t('The next check runs it: no gate yet') : t('The next check runs it, changed: {0}', tonight.changes.map((change) => t(change.field)).join(', '))}</span>}
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
