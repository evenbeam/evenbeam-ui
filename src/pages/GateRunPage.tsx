import { useQueryClient } from '@tanstack/react-query';
import { Download, Play, RotateCw, Workflow } from 'lucide-react';
import { useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { keys, useAssets, useGate, useProjects, useRun, useStartGate } from '../api/queries';
import { useRunEvents } from '../api/runEvents';
import { ServerText } from '../api/serverText';
import { useContinueGate } from '../api/suites';
import type { GateRun, Run } from '../api/types';
import { useAccess } from '../auth/session';
import { InputChanges, metricLabel, ResolvedInputs, UsageCard } from '../components/release';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, ErrorState, InfoBox, Mono, PageHeader, Spinner, StateChip, Table, Tabs, Td, Th, useToast, type StateTone, type TabItem } from '../components/ui';
import { StepBar, type BarStep, type StepTone } from '../agent/StepBar';
import { AgentRelease } from '../fleet/AgentRelease';
import { AnswerDots } from '../gates/AnswerDots';
import { AnswerTimes } from '../gates/AnswerTimes';
import { ChecksTable } from '../gates/ChecksTable';
import { GateProgress } from '../gates/GateProgress';
import type { StepState } from '../gates/GateSteps';
import { GateEvents } from '../gates/GateEvents';
import { StepTimes, WrongQuestions } from '../gates/WrongQuestions';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { formatPercent, formatSeconds, suiteName } from '../lib/format';
import { GateReport } from '../lib/gateReport';
import { cn } from '../lib/utils';
import { NotesCard } from '../notes/NotesCard';
import { QueuePlace } from '../runs/QueuePlace';
import { RunControls } from '../runs/RunControls';
import { SpendButton } from '../spend/SpendButton';
import { TriangleAlert } from 'lucide-react';

type GateTab = 'result' | 'speed' | 'inputs' | 'history' | 'comments';

/** One gate: its state on top, and one part of it at a time below (canvas: Gate). */
export function GateRunPage() {
  const id = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const gate = useGate(id);
  const projects = useProjects().data;
  const run = useRun(gate.data?.run_id);
  const queryClient = useQueryClient();
  const questions = useRef<HTMLDivElement>(null);
  const project = gate.data?.version.split('/')[0] ?? '';
  const datasets = useAssets('dataset', project || undefined).data ?? [];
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

  const { summary } = gate.data;
  const [agent, number] = gate.data.version.split('/')[1].split('@v');
  const count = run.data && GateProgress.answers(run.data);
  const team = projects?.find((item) => item.slug === project)?.team ?? null;
  const [dataset, datasetVersion] = (gate.data.dataset ?? '').split(' ')[0].split('@');
  const asset = datasets.find((item) => item.name === dataset);
  const studio = `/studio/flow?agent=${project}/${agent}&v=${number}${gate.data.run_id ? `&run=${gate.data.run_id}` : ''}`;
  const tabs: TabItem<GateTab>[] = [
    { value: 'result', label: t('Result') },
    ...(summary?.latency || gate.data.usage ? [{ value: 'speed' as const, label: t('Speed and tokens') }] : []),
    { value: 'inputs', label: t('Inputs') },
    { value: 'history', label: t('History') },
    { value: 'comments', label: t('Comments') },
  ];
  const tab = tabs.find((item) => item.value === params.get('tab'))?.value ?? 'result';
  const notes = [
    gate.data.own_data === false && t('This gate asked sample questions, not the questions of {0}. It is not a result of this agent and cannot make it live.', agent),
    Boolean(summary?.cut_answers) && t('{0} answers were cut at the token limit of the version. Raise max_tokens in a new version, or ask for shorter answers.', summary!.cut_answers),
    (gate.data.tries ?? 0) >= MANY_TRIES && t('{0} versions were tested with these questions. A version that wins now may only fit them. Add new questions.', gate.data.tries),
  ].filter((text): text is string => Boolean(text));
  return (
    <Page>
      <PageHeader
        crumb={
          <>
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
      <StateCard gate={gate.data} run={run.data} live={progress.nodes} studio={studio} />
      {notes.map((text) => (
        <InfoBox key={text} Icon={TriangleAlert} tone="warn">
          {text}
        </InfoBox>
      ))}
      <Tabs pills label={t('Parts of the gate')} items={tabs} value={tab} onChange={(value) => setParams(value === 'result' ? {} : { tab: value }, { replace: true })} />
      <div key={tab} className="eb-enter flex flex-col gap-3.5">
        {tab === 'result' && !summary && count && (
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="text-sm font-semibold text-strong">{t('Answers so far')}</h2>
            <AnswerDots done={count.done} total={count.total} />
          </Card>
        )}
        {tab === 'result' && !summary && !count && gate.data.verdict !== null && <NodeTable run={run.data} live={progress.nodes} lost={progress.lost} />}
        {tab === 'result' && summary && (
          <>
            <div className={cn('grid items-stretch gap-3.5', summary.latency && 'lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]')}>
              <ChecksTable
                summary={summary}
                version={`v${number}`}
                note={[gate.data.suite, gate.data.resolved?.candidate.name].filter(Boolean).join(' · ')}
                onWrong={() => questions.current?.scrollIntoView({ behavior: 'smooth' })}
              />
              {summary.latency && <AnswerTimes latency={summary.latency} run={run.data} />}
            </div>
            <div ref={questions} data-part="wrong" className="flex scroll-mt-20 flex-col gap-3.5">
              <WrongQuestions gate={gate.data} run={run.data} studio={studio} dataset={asset ? `/datasets/${asset.id}?v=${datasetVersion ?? ''}` : null} />
            </div>
          </>
        )}
        {tab === 'speed' && (
          <>
            <UsageCard latency={summary?.latency} usage={gate.data.usage} />
            <StepTimes gate={gate.data} />
          </>
        )}
        {tab === 'inputs' && (
          <>
            <TestedCard gate={gate.data} dataset={asset ? `/datasets/${asset.id}?v=${datasetVersion ?? ''}` : null} />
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
        {tab === 'comments' && <NotesCard project={project} team={team} kind="gate" target={String(gate.data.id)} title={t('Comments on this gate run')} />}
      </div>
    </Page>
  );
}

/** From here on, a win can be luck with these questions. */
const MANY_TRIES = 10;
const TONES: Record<string, StateTone> = { PASS: 'good', FAIL: 'bad', ERROR: 'bad', NOT_ENOUGH_DATA: 'wait', STOPPED: 'none' };
const STEP_TONES: Record<StepState, StepTone> = { waits: 'open', runs: 'now', done: 'done', failed: 'bad', stopped: 'open' };

/** The verdict in one line, what to do with it, and the four steps of the gate. */
function StateCard({ gate, run, live, studio }: { gate: GateRun; run: Run | undefined; live: Record<string, string>; studio: string }) {
  const count = run && GateProgress.answers(run);
  const silent = gate.verdict === null && run ? GateProgress.silentFor(run) : 0;
  const paused = gate.verdict === null && run?.status === 'paused';
  const state = paused
    ? { text: t('PAUSED'), tone: 'late' as const }
    : silent > 0
      ? { text: t('NO ANSWER'), tone: 'bad' as const }
      : gate.verdict === null
        ? { text: run?.status === 'queued' ? t('QUEUED') : t('RUNNING'), tone: 'wait' as const }
        : { text: t(gate.verdict.replaceAll('_', ' ')), tone: TONES[gate.verdict] ?? ('none' as const) };
  return (
    <Card role="region" data-state aria-label={t('State')} className="flex flex-col gap-4 px-5 py-[18px]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <StateChip tone={state.tone}>{state.text}</StateChip>
        <span role="status" className="min-w-52 flex-1 text-sm text-strong">
          {paused ? (
            t('{0} of {1} answers are kept. Resume it to get the verdict.', count?.done ?? 0, count?.total ?? '?')
          ) : silent > 0 ? (
            t('for {0} min. The model does not answer. Wait, or stop the gate. The answers so far stay.', silent)
          ) : (
            <VerdictReason gate={gate} run={run} count={count} error={run?.error ?? run?.nodes.find((node) => node.status === 'failed')?.error_message} />
          )}
        </span>
        <GateActions gate={gate} status={run?.status ?? 'running'} left={count ? count.total - count.done : undefined} studio={studio} />
      </div>
      <StepBar label={t('Steps of the gate')} steps={stepsOf(gate, run, live)} />
    </Card>
  );
}

function stepsOf(gate: GateRun, run: Run | undefined, live: Record<string, string>): BarStep[] {
  const { summary, verdict } = gate;
  const count = run && GateProgress.answers(run);
  const rows = summary?.rates[0]?.n;
  const seconds = Math.max(0, ...(run?.nodes.filter((node) => GateProgress.isAnswer(node.node_type)).map((node) => node.duration_s ?? 0) ?? []));
  const notes = [
    rows !== undefined ? String(rows) : undefined,
    verdict === null && count ? t('{0} of {1}', count.done, count.total) : seconds >= 1 ? formatSeconds(seconds) : undefined,
    summary ? String(summary.checks.length) : undefined,
    verdict ? t(verdict.replaceAll('_', ' ')) : undefined,
  ];
  // Without its run the verdict still tells how far the gate came.
  const states = run ? GateProgress.steps(gate, run, live) : null;
  return [t('Rows'), t('Answers'), t('Checks'), t('Verdict')].map((name, index) => {
    const tone = states ? STEP_TONES[states[index].state] : verdict === null ? 'open' : 'done';
    return { name, note: notes[index], tone: index === 3 && verdict !== null && verdict !== 'PASS' ? (verdict === 'FAIL' || verdict === 'ERROR' ? 'bad' : 'now') : tone };
  });
}

/** What the gate tested. */
function TestedCard({ gate, dataset }: { gate: GateRun; dataset: string | null }) {
  const facts: [string, string, string | null][] = [
    [t('Suite'), gate.suite, `/suites?name=${suiteName(gate.suite)}`],
    [t('Dataset'), gate.own_data === false ? t('sample questions') : (gate.dataset ?? t('deleted dataset')), dataset],
    [t('Compared with'), gate.baseline ?? t('nothing'), null],
  ];
  return (
    <Card>
      <CardHeader title={t('What it tested')} />
      <dl>
        {facts.map(([name, value, to]) => (
          <div key={name} className="flex min-h-[42px] items-center gap-4 border-t border-line px-[18px] py-2 text-[13px]">
            <dt className="w-32 text-ink-muted">{name}</dt>
            <dd className="min-w-0 break-words text-ink">
              {to ? (
                <Link to={to} className="text-link hover:underline">
                  {value}
                </Link>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function VerdictReason({ gate, run, count, error }: { gate: GateRun; run: Run | undefined; count: { done: number; total: number } | undefined; /** Why its run broke or stopped. */ error?: string | null }) {
  const checks = gate.summary?.checks ?? [];
  const failed = checks.filter((check) => check.verdict !== 'PASS');
  const short = checks.find((check) => check.n_needed);
  const main = AgentRelease.rateOf(gate.summary);
  const limit = main?.check?.threshold;
  // The rate that the gate is about says more than the names of the checks.
  const inNumbers = main && limit != null && t('{0} of {1} right. The sure part starts at {2}, the limit is {3}.', main.rate.k, main.rate.n, formatPercent(main.rate.lower, 0), formatPercent(limit, 0));
  const others = failed.filter((check) => check !== main?.check).map((check) => metricLabel(check.name));
  let text: string;
  if (gate.verdict === null) text = count ? [t('{0} of {1} answers', count.done, count.total), run && GateProgress.leftText(run, count)].filter(Boolean).join(', ') : t('The gate runs. The page follows its nodes and shows the checks when it ends.');
  else if (gate.verdict === 'PASS') text = inNumbers || t('All {0} checks passed. The version can go to production.', checks.length);
  else if (gate.verdict === 'STOPPED' && gate.can_continue && count) text = [t('{0} answers are kept, no verdict.', count.done), error && ServerText.say(error)].filter(Boolean).join(' ');
  else if (gate.verdict === 'STOPPED') text = t('The gate was stopped before it ended. It gives no verdict. An earlier verdict of this version stays. Re-run it to get one.');
  else if (gate.verdict === 'ERROR') text = error ? ServerText.say(error) : t('The run stopped with an error before the gate node. Look at the failed node in “What happened”.');
  else {
    const more = short?.n_needed ? t('{0} items are not enough to prove the rate: about {1} items would be needed. ', short.n, short.n_needed) : '';
    text = more + (inNumbers && others.length === 0 ? inNumbers : [inNumbers, t('Not passed: {0}.', failed.map((item) => metricLabel(item.name)).join(', '))].filter(Boolean).join(' '));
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
function GateActions({ gate, status, left, studio }: { gate: GateRun; status: Run['status']; left: number | undefined; studio: string }) {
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
      {access?.canIn('gate.run', access.teamOf(project), project) && (
        <SpendButton
          project={project}
          work={() => ({ gate: { agent, version: Number(number), suite: suiteName(gate.suite) } })}
          title={t('Run gate')}
                    onSpend={rerun}
          busy={start.isPending}
          disabled={gate.verdict === null}
        >
          <RotateCw aria-hidden className="size-4" /> {gate.can_continue ? t('Start again') : t('Re-run')}
        </SpendButton>
      )}
      {gate.verdict !== null && (
      <Button onClick={() => new GateReport(gate).download()} >
        <Download aria-hidden className="size-4" /> {t('Export report')}
      </Button>
      )}
      {gate.can_continue && access?.canIn('gate.run', access.teamOf(project), project) && (
        <SpendButton
          project={project}
          work={() => ({ rest_of: gate.run_id! })}
          data-go="rest"
          title={t('Continue the gate')}
                    variant="primary"
          busy={resume.isPending}
          onSpend={() => resume.mutate(gate.id, { onSuccess: (next) => navigate(`/gates/${next.id}`), onError: (error) => toast(error.message, 'error') })}
        >
          <Play aria-hidden className="size-4" /> {left ? t('Continue with {0} rows', left) : t('Continue')}
        </SpendButton>
      )}
      {gate.verdict === 'PASS' && (
        <Link to={`/agents/${project}/${agent}?v=${number}`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
          {t('Go to v{0}', number)}
        </Link>
      )}
      {gate.run_id && gate.verdict !== 'PASS' && (
        <Link to={gate.summary?.steps?.length ? studio : `/studio?run=${gate.run_id}`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS[gate.verdict === 'FAIL' ? 'primary' : 'secondary'])}>
          <Workflow aria-hidden className="size-4" /> {t('Open in Studio')}
        </Link>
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
