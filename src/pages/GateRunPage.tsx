import { SpendButton } from '../spend/SpendButton';
import { useQueryClient } from '@tanstack/react-query';
import { Download, Play, RotateCw, Workflow } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { keys, useGate, useProjects, useRun, useStartGate } from '../api/queries';
import { useContinueGate } from '../api/suites';
import { useRunEvents } from '../api/runEvents';
import { ServerText } from '../api/serverText';
import type { GateRun, Run } from '../api/types';
import { useAccess } from '../auth/session';
import { InputChanges, ResolvedInputs, UsageCard, headlineRate, metricLabel } from '../components/release';
import {
  BUTTON_BASE,
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  Button,
  Card,
  CardHeader,
  ErrorState,
  GLOSSARY,
  HelpTip,
  Mono,
  PageHeader,
  Spinner,
  StateBar,
  Table,
  Tabs,
  Td,
  Th,
  useToast,
  type StateTone,
  type TabItem,
} from '../components/ui';
import { FlowSteps } from '../gates/FlowSteps';
import { GateProgress } from '../gates/GateProgress';
import { AnswerDots } from '../gates/AnswerDots';
import { GateChecks } from '../gates/GateChecks';
import { GateEvents, GateStages } from '../gates/GateStory';
import { Page } from '../layout/AppShell';
import { formatSeconds, suiteName } from '../lib/format';
import { GateReport } from '../lib/gateReport';
import { cn } from '../lib/utils';
import { QueuePlace } from '../runs/QueuePlace';
import { RunControls } from '../runs/RunControls';
import { t } from '../i18n';
import { NotesCard } from '../notes/NotesCard';

type GateTab = 'result' | 'steps' | 'speed' | 'inputs' | 'history' | 'comments';

/** One gate: its state on top, and one part of it at a time below. */
export function GateRunPage() {
  const id = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const gate = useGate(id);
  const projects = useProjects().data;
  const run = useRun(gate.data?.run_id);
  const queryClient = useQueryClient();
  const progress = useRunEvents(gate.data?.verdict === null ? gate.data.run_id : null, () => {
    void queryClient.invalidateQueries({ queryKey: keys.gate(id) });
    if (gate.data?.run_id) void queryClient.invalidateQueries({ queryKey: keys.run(gate.data.run_id) });
  });

  if (gate.error) {
    return (
      <Page>
        <ErrorState error={gate.error} />
      </Page>
    );
  }
  if (gate.isPending) return <Spinner />;

  const [project, rest] = gate.data.version.split('/');
  const [agent, number] = rest.split('@v');
  const count = run.data && GateProgress.answers(run.data);
  const paused = gate.data.verdict === null && run.data?.status === 'paused';
  const steps = gate.data.summary?.steps ?? [];
  const tabs: TabItem<GateTab>[] = [
    { value: 'result', label: t('Result') },
    ...(steps.length ? [{ value: 'steps' as const, label: t('Wrong answers'), count: steps[0].wrong_answers || undefined }] : []),
    ...(gate.data.summary?.latency || gate.data.usage ? [{ value: 'speed' as const, label: t('Speed and tokens') }] : []),
    ...(gate.data.resolved || gate.data.changes ? [{ value: 'inputs' as const, label: t('Inputs') }] : []),
    { value: 'history', label: t('What happened') },
    { value: 'comments', label: t('Comments') },
  ];
  const tab = tabs.find((item) => item.value === params.get('tab'))?.value ?? 'result';
  const silent = gate.data.verdict === null && run.data ? GateProgress.silentFor(run.data) : 0;
  return (
    <Page>
      <PageHeader
        crumb={
          <>
            {project} /{' '}
            <Link to="/gates" className="hover:text-ink">
              {t('Gates')}
            </Link>{' '}
            /{' '}
            <Link to={`/agents/${project}/${agent}?v=${number}`} className="hover:text-ink">
              {`${agent} v${number}`}
            </Link>
          </>
        }
        title={t('Gate #{0}', gate.data.id)}
      />
      <StateBar
        label={t('State')}
        state={paused ? t('PAUSED') : silent > 0 ? t('NO ANSWER') : gate.data.verdict === null ? t('RUNNING') : t(gate.data.verdict.replaceAll('_', ' '))}
        tone={paused ? 'late' : silent > 0 ? 'bad' : (BAR_TONE[gate.data.verdict ?? 'RUNNING'] ?? 'none')}
        line={
          paused ? (
            t('{0} of {1} answers are kept. Resume it to get the verdict.', count?.done ?? 0, count?.total ?? '?')
          ) : silent > 0 ? (
            t('for {0} min. The model does not answer. Wait, or stop the gate. The answers so far stay.', silent)
          ) : (
            <VerdictReason gate={gate.data} count={run.data && GateProgress.answers(run.data)} error={run.data?.error ?? run.data?.nodes.find((node) => node.status === 'failed')?.error_message} />
          )
        }
      >
        <GateActions gate={gate.data} status={run.data?.status ?? 'running'} left={count ? count.total - count.done : undefined} />
      </StateBar>
      {gate.data.own_data === false && (
        <p role="note" className="rounded-xl border border-line bg-surface px-[18px] py-3 text-sm text-warn">
          {t('This gate asked sample questions, not the questions of {0}. It is not a result of this agent and cannot make it live.', agent)}
        </p>
      )}
      {Boolean(gate.data.summary?.cut_answers) && (
        <p role="note" className="rounded-xl border border-line bg-surface px-[18px] py-3 text-sm text-warn">
          {t('{0} answers were cut at the token limit of the version. Raise max_tokens in a new version, or ask for shorter answers.', gate.data.summary!.cut_answers)}
        </p>
      )}
      {(gate.data.tries ?? 0) >= MANY_TRIES && (
        <p role="note" className="rounded-xl border border-line bg-surface px-[18px] py-3 text-sm text-warn">
          {t('{0} versions were tested with these questions. A version that wins now may only fit them. Add new questions.', gate.data.tries)}
        </p>
      )}
      <Tabs label={t('Parts of the gate')} items={tabs} value={tab} onChange={(value) => setParams(value === 'result' ? {} : { tab: value }, { replace: true })} />
      <div key={tab} className="eb-enter flex flex-col gap-3.5">
        {tab === 'result' && (
          <>
            {run.data && <GateStages steps={GateProgress.steps(gate.data, run.data, progress.nodes)} />}
            <GateCard gate={gate.data} count={count} />
            {gate.data.summary && <GateChecks summary={gate.data.summary} />}
          </>
        )}
        {tab === 'steps' && <FlowSteps gate={gate.data} run={run.data} />}
        {tab === 'speed' && <UsageCard latency={gate.data.summary?.latency} usage={gate.data.usage} />}
        {tab === 'inputs' && (
          <>
            {gate.data.changes && <InputChanges changes={gate.data.changes} />}
            {gate.data.resolved && <ResolvedInputs resolved={gate.data.resolved} />}
          </>
        )}
        {tab === 'history' && (
          <>
            <GateEvents gate={gate.data} run={run.data} />
            <NodeTable run={run.data} live={progress.nodes} lost={progress.lost} />
          </>
        )}
        {tab === 'comments' && <NotesCard project={project} team={projects?.find((item) => item.slug === project)?.team ?? null} kind="gate" target={String(gate.data.id)} title={t('Comments on this gate run')} />}
      </div>
    </Page>
  );
}

/** From here on, a win can be luck with these questions. */
const MANY_TRIES = 10;
const BAR_TONE: Record<string, StateTone> = { PASS: 'good', FAIL: 'bad', ERROR: 'bad', NOT_ENOUGH_DATA: 'wait', RUNNING: 'wait' };

/** The answers as dots, and what the gate tested. */
function GateCard({ gate, count }: { gate: GateRun; count: { done: number; total: number } | undefined }) {
  const rate = headlineRate(gate.summary, 'match', 'schema_valid', 'json_valid', 'security_recall');
  const model = gate.resolved?.candidate;
  const facts: [string, ReactNode][] = [
    [
      t('Suite'),
      <Link key="suite" to={`/suites?name=${suiteName(gate.suite)}`} className="text-link hover:underline">
        {gate.suite}
      </Link>,
    ],
    [t('Dataset'), gate.own_data === false ? t('sample questions') : (gate.dataset ?? t('deleted dataset'))],
  ];
  if (model) facts.push([t('Model'), model.name]);
  if (gate.baseline) facts.push([t('Compared with'), gate.baseline]);
  return (
    <Card className="flex flex-col gap-4 p-5">
      {rate ? (
        <>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-strong">
            {metricLabel(rate.name)} · {t('{0} of {1} right', rate.k, rate.n)}
            <HelpTip label={t('Why {0}?', gate.verdict ?? 'running')} title={t('Why this verdict?')} text={GLOSSARY.wilson} />
          </div>
          <AnswerDots done={rate.n} total={rate.n} right={rate.k} />
        </>
      ) : (
        count && <AnswerDots done={count.done} total={count.total} />
      )}
      <dl className="flex flex-wrap gap-x-8 gap-y-2 text-[13px]">
        {facts.map(([name, value]) => (
          <div key={name} className="flex gap-2">
            <dt className="text-ink-muted">{name}</dt>
            <dd className="min-w-0 break-words text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function VerdictReason({ gate, count, error }: { gate: GateRun; count: { done: number; total: number } | undefined; /** Why its run broke or stopped. */ error?: string | null }) {
  const checks = gate.summary?.checks ?? [];
  const failed = checks.filter((check) => check.verdict !== 'PASS');
  const short = checks.find((check) => check.n_needed);
  let text: string;
  if (gate.verdict === null) text = count ? t('{0} of {1} answers', count.done, count.total) : t('The gate runs. The page follows its nodes and shows the checks when it ends.');
  else if (gate.verdict === 'PASS') text = t('All {0} checks passed. The version can go to production.', checks.length);
  else if (gate.verdict === 'STOPPED' && gate.can_continue && count) text = [t('{0} answers are kept, no verdict.', count.done), error && ServerText.say(error)].filter(Boolean).join(' ');
  else if (gate.verdict === 'STOPPED') text = t('The gate was stopped before it ended. It gives no verdict. An earlier verdict of this version stays. Re-run it to get one.');
  else if (gate.verdict === 'ERROR') text = error ? ServerText.say(error) : t('The run stopped with an error before the gate node. Look at the failed node in “What happened”.');
  else {
    const more = short?.n_needed ? t('{0} items are not enough to prove the rate: about {1} items would be needed. ', short.n, short.n_needed) : '';
    text = more + t('{0} of {1} checks did not pass: {2}.', failed.length, checks.length, failed.map((item) => metricLabel(item.name)).join(', '));
  }
  return (
    <>
      {text}
      {gate.reused && t(' This result was reused: the version and the suite did not change.')}
      {gate.verdict === null && <QueuePlace runId={gate.run_id} />}
    </>
  );
}

/** Open in Studio, the report and a new run of the same gate. */
function GateActions({ gate, status, left }: { gate: GateRun; status: Run['status']; left: number | undefined }) {
  const access = useAccess();
  const start = useStartGate();
  const resume = useContinueGate();
  const navigate = useNavigate();
  const toast = useToast();
  const [project, rest] = gate.version.split('/');
  const [agent, number] = rest.split('@v');
  const rerun = () =>
    start.mutate(
      { project, agent, number: Number(number), suite: suiteName(gate.suite), force: true },
      {
        onSuccess: (next) => navigate(`/gates/${next.id}`),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <div className="flex flex-wrap gap-2.5">
      {gate.run_id && gate.verdict === null && <RunControls runId={gate.run_id} project={project} status={status} stopLabel={t('Stop gate {0}', gate.id)} />}
      {gate.verdict === 'FAIL' && Boolean(gate.summary?.steps?.[0]?.wrong_answers) && (
        <Link to="?tab=steps" className={cn(BUTTON_BASE, BUTTON_SIZES.sm, 'min-h-9', BUTTON_VARIANTS.primary)}>
          {t('See the {0} wrong questions', gate.summary!.steps![0].wrong_answers)}
        </Link>
      )}
      {gate.verdict === 'PASS' && (
        <Link to={`/agents/${project}/${agent}?v=${number}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, 'min-h-9', BUTTON_VARIANTS.primary)}>
          {t('Go to v{0}', number)}
        </Link>
      )}
      {gate.run_id && (
        <Link to={gate.summary?.steps?.length ? `/studio/flow?agent=${project}/${agent}&v=${number}&run=${gate.run_id}` : `/studio?run=${gate.run_id}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, 'min-h-9', BUTTON_VARIANTS.secondary)}>
          <Workflow aria-hidden className="size-4" /> {t('Open in Studio')}
        </Link>
      )}
      <Button size="sm" className="min-h-9" onClick={() => new GateReport(gate).download()} disabled={gate.verdict === null}>
        <Download aria-hidden className="size-4" /> {t('Export report')}
      </Button>
      {access?.canIn('gate.run', access.teamOf(project), project) && (
        <SpendButton
          project={project}
          work={() => ({ gate: { agent, version: Number(number), suite: suiteName(gate.suite) } })}
          title={t('Run gate')}
          size="sm"
          className="min-h-9"
          onSpend={rerun}
          busy={start.isPending}
          disabled={gate.verdict === null}
        >
          <RotateCw aria-hidden className="size-4" /> {gate.can_continue ? t('Start again') : t('Re-run')}
        </SpendButton>
      )}
      {gate.can_continue && access?.canIn('gate.run', access.teamOf(project), project) && (
        <SpendButton
          project={project}
          work={() => ({ rest_of: gate.run_id! })}
          title={t('Continue the gate')}
          size="sm"
          variant="primary"
          className="min-h-9"
          busy={resume.isPending}
          onSpend={() => resume.mutate(gate.id, { onSuccess: (next) => navigate(`/gates/${next.id}`), onError: (error) => toast(error.message, 'error') })}
        >
          <Play aria-hidden className="size-4" /> {left ? t('Continue with {0} rows', left) : t('Continue')}
        </SpendButton>
      )}
    </div>
  );
}

const NODE_STATUS: Record<string, string> = {
  succeeded: 'text-pass',
  stopped: 'text-ink-muted',
  failed: 'text-fail',
  running: 'text-run',
  skipped: 'text-ink-muted',
  pending: 'text-ink-muted',
};

function NodeTable({ run, live, lost }: { run: Run | undefined; live: Record<string, string>; lost: boolean }) {
  if (!run) return null;
  return (
    <Card>
      <CardHeader title={t('Workflow nodes ({0})', run.nodes.length)} actions={lost && <p className="text-xs text-warn">{t('Live updates stopped. Reload the page.')}</p>} />
      <Table>
        <thead>
          <tr>
            <Th>{t('Node')}</Th>
            <Th>{t('Type')}</Th>
            <Th>{t('Status')}</Th>
            <Th>{t('Duration')}</Th>
            <Th>{t('Error')}</Th>
          </tr>
        </thead>
        <tbody>
          {run.nodes.map((node) => {
            const status = GateProgress.statusOf(run, node, live);
            return (
              <tr key={node.node_id}>
                <Td>
                  <Mono>{node.node_id}</Mono>
                </Td>
                <Td className="text-xs">{node.node_type}</Td>
                <Td className={cn('text-xs font-medium', NODE_STATUS[status])}>{t(status)}</Td>
                <Td>{node.duration_s === null || node.duration_s === undefined ? '–' : <Mono>{formatSeconds(node.duration_s)}</Mono>}</Td>
                <Td className="max-w-md text-xs text-fail">{node.error_message && ServerText.say(node.error_message)}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
