import { MoonStar, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useOperation } from '../api/platform';
import { useFleet, useNight, useNights, useStartNight, useSystemStatus } from '../api/queries';
import type { NightSummary, RevalidationEntry } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, EmptyState, ErrorState, Modal, Mono, Spinner, StateBar, Table, Td, Th, VerdictBadge, useToast } from '../components/ui';
import { AgentRelease } from '../fleet/AgentRelease';
import { formatAgo, formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { t } from '../i18n';
import { useSelectedProject } from '../projects/ProjectContext';
import { localHour } from '../operate/hours';
import { CheckSettings } from '../operate/CheckSettings';
import { LiveVersionsCard } from './LiveVersionsCard';

/** After this time without a check, something is wrong with the scheduler. */
const PROOF_HOURS = 26;
const OUTCOME = { ran: 'text-ink', skipped: 'text-ink-muted', error: 'text-fail' } as const;

/**
 * Each night the production
 * versions whose gate inputs changed (or whose last gate is old) get a new
 * gate; the others keep their result. Affected versions show what the
 * next night will run.
 */
export function NightlyChecks() {
  const nights = useNights();
  const canStart = useAccess()?.canAdmin('platform.admin') ?? false;
  const start = useStartNight();
  const operation = useOperation(canStart).data;
  const hour = operation?.nightly_hour_utc;
  const toast = useToast();
  const [chosen, setChosen] = useState<number | null>(null);
  const [window, setWindow] = useState<'settings' | 'earlier' | null>(null);
  const shown = chosen ?? nights.data?.[0]?.id ?? null;

  const runNow = () =>
    start.mutate(undefined, {
      onSuccess: (report) => {
        setChosen(report.id);
        toast(t('Check #{0}: {1} gate(s) started, {2} kept.', report.id, report.ran, report.skipped), 'success');
      },
      onError: (error) => toast(error.message, 'error'),
    });

  const on = useSystemStatus().data?.nightly_on ?? true;
  const live = AgentRelease.fromFleet(useFleet().data ?? []).filter((agent) => agent.head.stage === 'production');
  const proven = live.filter((agent) => !['fails', 'unchecked', 'running'].includes(agent.state)).length;
  const last = nights.data?.[0];
  const late = last !== undefined && Date.now() - new Date(last.started_at).getTime() > (operation?.proof_hours ?? PROOF_HOURS) * 3_600_000;
  const state = !on ? t('OFF') : !last ? t('NO CHECK YET') : late ? t('NOT RUNNING') : live.length ? t('{0} OF {1} PROVEN', proven, live.length) : t('RUNNING');
  const tone = !on || !last ? 'none' : late ? 'bad' : proven === live.length ? 'good' : 'wait';
  return (
    <>
      {nights.data && (
        <StateBar
          label={t('State')}
          state={state}
          tone={tone}
          line={
            !on
              ? t('No check starts by itself. A gate by hand still checks a version.')
              : !last
                ? t('The scheduler runs the first check tonight.')
                : late
                  ? t('No check since {0}. Look at the scheduler.', formatDate(last.started_at))
                  : hour === undefined
                    ? t('Last check {0}, the next one tonight.', formatAgo(last.started_at))
                    : t('Last check {0}, next at {1}', formatAgo(last.started_at), localHour(hour))
          }
        >
          {canStart && (
            <>
              <Button onClick={() => setWindow('settings')}>
                <Settings2 aria-hidden className="size-4" /> {t('Settings')}
              </Button>
              <Button variant="primary" busy={start.isPending} onClick={runNow}>
                <MoonStar aria-hidden className="size-4" /> {t('Check now')}
              </Button>
            </>
          )}
        </StateBar>
      )}
      <LiveVersionsCard night={last?.id ?? null} />
      {nights.error ? (
        <Card>
          <ErrorState error={nights.error} />
        </Card>
      ) : nights.isPending ? (
        <Spinner />
      ) : shown === null ? (
        <Card>
          <EmptyState title={t('No check yet.')}>{on && t('The scheduler runs the first check tonight.')}</EmptyState>
        </Card>
      ) : (
        <NightReportCard id={shown} onEarlier={nights.data.length > 1 ? () => setWindow('earlier') : undefined} />
      )}
      {window === 'settings' && <CheckSettings live={live.length} onClose={() => setWindow(null)} />}
      {window === 'earlier' && nights.data && (
        <Modal title={t('Earlier checks')} onClose={() => setWindow(null)} wide>
          <NightTable
            nights={nights.data}
            chosen={shown}
            onChoose={(id) => {
              setChosen(id);
              setWindow(null);
            }}
          />
        </Modal>
      )}
    </>
  );
}

function NightTable({ nights, chosen, onChoose }: { nights: NightSummary[]; chosen: number | null; onChoose: (id: number) => void }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>{t('Check')}</Th>
          <Th>{t('Started')}</Th>
          <Th>{t('By')}</Th>
          <Th>{t('Gates run')}</Th>
          <Th>{t('Kept')}</Th>
          <Th>{t('Errors')}</Th>
        </tr>
      </thead>
      <tbody>
        {nights.map((night) => (
          <tr key={night.id} onClick={() => onChoose(night.id)} className={cn('cursor-pointer hover:bg-raised/50', night.id === chosen && 'bg-amber-soft/45')}>
            <Td>
              <button type="button" className="text-link hover:underline">
                {t('Check #{0}', night.id)}
              </button>
            </Td>
            <Td>{formatDate(night.started_at)}</Td>
            <Td>{night.started_by ?? t('schedule')}</Td>
            <Td>{night.ran}</Td>
            <Td>{night.skipped}</Td>
            <Td className={night.errors ? 'text-fail' : undefined}>{night.errors}</Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function NightReportCard({ id, onEarlier }: { id: number; onEarlier?: () => void }) {
  const night = useNight(id);
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-[18px] py-[13px]">
        <h2 className="text-sm font-semibold text-strong">{t('Check #{0}', id)}</h2>
        <span className="flex-1" />
        {night.data && (
          <span className="text-xs text-ink-muted">
            {formatDate(night.data.started_at)}, {night.data.started_by ? t('by {0}', night.data.started_by) : t('by schedule')}
          </span>
        )}
        {onEarlier && (
          <Button variant="ghost" size="sm" onClick={onEarlier}>
            {t('Earlier checks')}
          </Button>
        )}
      </div>
      {night.error ? (
        <ErrorState error={night.error} />
      ) : night.isPending ? (
        <Spinner />
      ) : night.data.entries.length === 0 ? (
        <p className="p-4 text-sm text-ink-muted">{t('No production version that you can read.')}</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th className="pl-[18px]">{t('Version')}</Th>
              <Th>{t('What it did')}</Th>
              <Th>{t('Reason')}</Th>
              <Th>{t('Gate')}</Th>
            </tr>
          </thead>
          <tbody>
            {night.data.entries.map((entry) => (
              <EntryRow key={entry.version} entry={entry} />
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

function EntryRow({ entry }: { entry: RevalidationEntry }) {
  // A check can hold versions of other projects: those keep the name of their project.
  const here = entry.version.startsWith(`${useSelectedProject()}/`);
  return (
    <tr>
      <Td className="py-3 pl-[18px]">
        <Mono title={entry.version}>{here ? entry.version.split('/').at(-1) : entry.version}</Mono>
      </Td>
      <Td className={OUTCOME[entry.outcome]}>{t(entry.outcome)}</Td>
      <Td>{t(entry.reason)}</Td>
      <Td>
        {entry.gate_id ? (
          <Link to={`/gates/${entry.gate_id}`} className="inline-flex items-center gap-2 hover:text-link">
            #{entry.gate_id} <VerdictBadge verdict={entry.verdict} />
          </Link>
        ) : (
          <span className="text-ink-muted">–</span>
        )}
      </Td>
    </tr>
  );
}
