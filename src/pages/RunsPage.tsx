import { GitCompareArrows, Workflow } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useRuns, useSavedWorkflows, useSystemStatus } from '../api/queries';
import type { RunSummary } from '../api/types';
import { Button, Card, EmptyState, ErrorState, Mono, PageHeader, Pager, Progress, SelectField, Spinner } from '../components/ui';
import { useAccess } from '../auth/session';
import { Page } from '../layout/AppShell';
import { formatAgo, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { QueuePlace } from '../runs/QueuePlace';
import { RunQueueCard } from '../runs/RunQueueCard';
import { RunControls } from '../runs/RunControls';
import { RunStory } from '../studio/RunStory';
import { t } from '../i18n';

const PILL = {
  succeeded: { label: t('DONE'), className: 'bg-pass-bg text-pass', tone: 'pass', value: 1 },
  failed: { label: t('FAILED'), className: 'bg-fail-bg text-fail', tone: 'fail', value: 1 },
  stopped: { label: t('STOPPED'), className: 'bg-nd-bg text-nd', tone: 'nd', value: 1 },
  paused: { label: t('PAUSED'), className: 'bg-late-bg text-late', tone: 'nd', value: 0.6 },
  running: { label: t('RUNNING'), className: 'bg-run-bg text-run', tone: 'run', value: 0.6 },
  queued: { label: t('QUEUED'), className: 'bg-nd-bg text-nd', tone: 'nd', value: 0 },
} as const;

/** A run with a gate node shows what the gate decided, not only that the run ended. */
const VERDICTS: Record<string, { label: string; className: string; tone: 'pass' | 'fail' | 'nd'; value: number }> = {
  PASS: { label: t('PASS'), className: 'bg-pass-bg text-pass', tone: 'pass', value: 1 },
  FAIL: { label: t('FAIL'), className: 'bg-fail-bg text-fail', tone: 'fail', value: 1 },
  NOT_ENOUGH_DATA: { label: t('NOT ENOUGH DATA'), className: 'bg-nd-bg text-nd', tone: 'nd', value: 1 },
};

const PAGE = 24;

/** The agent version that a try in Studio came from. */
function TryOf({ version }: { version: string }) {
  const [ref, number] = version.split('@v');
  return (
    <Link to={`/agents/${ref}?v=${number}`} className="text-link hover:underline">
      {t('try of {0}', version.split('/').pop()!)}
    </Link>
  );
}

/** Workflow runs as cards; two chosen runs open the compare page (canvas: Runs). */
export function RunsPage() {
  const [params, setParams] = useSearchParams();
  const workflowId = params.get('workflow') ? Number(params.get('workflow')) : null;
  const [offset, setOffset] = useState(0);
  const runs = useRuns(workflowId, offset, PAGE);
  const workflows = useSavedWorkflows();
  const system = useSystemStatus();
  const [chosen, setChosen] = useState<string[]>([]);
  const navigate = useNavigate();
  const canVersion = useAccess()?.can('version.create') ?? false;

  const toggle = (id: string) => setChosen((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-2)));
  const seen = useRef(new Map<string, RunSummary>());
  for (const run of runs.data?.runs ?? []) seen.current.set(run.id, run);
  // The two chosen runs can be on different pages.
  const picked = chosen.flatMap((id) => seen.current.get(id) ?? []);
  const queue = system.data?.runs;

  return (
    <Page>
      <PageHeader
        title={t('Runs')}
        description={t('Workflow runs of this project, from Studio and gates. Choose two to compare.')}
        actions={
          queue && (
            <span className="flex items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px]">
              <span aria-hidden className="size-2 rounded-full bg-primary-500" />
              {t('Queue:')} {queue.running} {t('running ·')} {queue.waiting} {t('waiting')}
            </span>
          )
        }
      />
      <div className="max-w-xs">
        <SelectField
          search
          label={t('Workflow')}
          value={workflowId ?? ''}
          onChange={(event) => {
            setChosen([]);
            setOffset(0);
            setParams(event.target.value ? { workflow: event.target.value } : {});
          }}
        >
          <option value="">{t('All runs')}</option>
          {(workflows.data ?? []).map((workflow) => (
            <option key={workflow.id} value={workflow.id} data-line={workflow.description}>
              {workflow.name}
            </option>
          ))}
        </SelectField>
      </div>
      {runs.error ? (
        <ErrorState error={runs.error} />
      ) : runs.isPending ? (
        <Spinner />
      ) : runs.data.total === 0 ? (
        <Card>
          <EmptyState title={t('No runs yet.')}>{t('Run a workflow in Studio. Save it first to see its runs here by workflow.')}</EmptyState>
        </Card>
      ) : (
        <ul aria-label={t('Runs')} className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {runs.data.runs.map((run) => {
            const pill = (run.status === 'succeeded' && VERDICTS[run.verdict ?? '']) || PILL[run.status];
            const on = chosen.includes(run.id);
            const short = run.id.slice(0, 8);
            return (
              <li
                key={run.id}
                className={cn('eb-enter flex flex-col gap-2.5 rounded-[14px] border bg-surface p-4 backdrop-blur-sm transition', on ? 'border-primary-500' : 'border-line hover:border-line-strong')}
              >
                <div className="flex items-center gap-2">
                  <input type="checkbox" aria-label={t('Choose run {0}', short)} checked={on} onChange={() => toggle(run.id)} className="size-[18px] accent-[#f59e0b]" />
                  <Mono className="text-sm font-semibold text-strong">Run {short}</Mono>
                  <span className="flex-1" />
                  <span className={cn('rounded-full px-2.5 py-[3px] text-[11px] font-bold', pill.className)}>{pill.label}</span>
                </div>
                <Progress value={run.total && (run.status === 'running' || run.status === 'paused') ? (run.answered ?? 0) / run.total : pill.value} tone={pill.tone} label={t('Run {0}: {1}', short, pill.label)} />
                <div className="flex flex-wrap gap-3 text-xs text-ink-muted">
                  <span>
                    <Mono className="text-xs">{run.workflow_version ?? run.workflow_name}</Mono>
                    {!run.workflow_version && <span className="ml-1.5">{t('not saved')}</span>}
                  </span>
                  {run.started_from && <TryOf version={run.started_from} />}
                  <span>
                    {formatAgo(run.created_at)}
                    {run.finished_at && ` · ${formatSeconds((Date.parse(run.finished_at) - Date.parse(run.created_at)) / 1000)}`}
                  </span>
                </div>
                <div className="text-[13px]">{run.status === 'queued' ? <QueuePlace runId={run.id} /> : run.status === 'running' ? RunStory.progress(run.created_at, run.answered, run.total) : run.status === 'paused' ? [run.total && t('{0} of {1} answers', run.answered ?? 0, run.total), t('waits until someone resumes it')].filter(Boolean).join(' · ') : run.status === 'failed' ? t('stopped with an error') : run.status === 'stopped' ? t('stopped by a user') : t('finished')}</div>
                <div className="mt-auto flex flex-wrap items-center justify-end gap-3 border-t border-line pt-2.5">
                  {(run.status === 'queued' || run.status === 'running' || run.status === 'paused') && <RunControls runId={run.id} project={run.project ?? ''} status={run.status} name={short} stopLabel={t('Stop run {0}', short)} />}
                  {canVersion && run.status === 'succeeded' && (
                    <Link to={`/runs/${run.id}/version`} className="text-xs text-link hover:underline">
                      {t('Create version')}
                    </Link>
                  )}
                  {run.gate_id && (
                    <Link to={`/gates/${run.gate_id}`} className="text-xs text-link hover:underline">
                      {t('Gate #{0}', run.gate_id)}
                    </Link>
                  )}
                  <Link
                    to={`/studio?run=${run.id}`}
                    aria-label={t('Open run {0} in Studio', short)}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line-strong px-2.5 text-xs text-ink transition-colors hover:border-primary-500"
                  >
                    <Workflow aria-hidden className="size-3.5" /> {t('Open in Studio')}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager offset={offset} limit={PAGE} total={runs.data?.total ?? 0} onChange={setOffset} />
      <section
        aria-label={t('Chosen runs')}
        className={cn('flex flex-wrap items-center gap-4 rounded-[14px] border bg-surface px-5 py-[18px] backdrop-blur-sm', picked.length === 2 ? 'border-primary-500' : 'border-line')}
      >
        <span className="text-[15px] font-semibold text-strong">
          {picked.length === 1 ? t('1 run chosen') : t('{0} runs chosen', picked.length)}
        </span>
        <span className="text-[13px] text-ink-muted">
          {picked.length === 2 ? picked.map((run) => run.workflow_version ?? run.workflow_name).join(' and ') : t('Choose two runs to compare their settings and results.')}
        </span>
        <span className="flex-1" />
        <Button variant="primary" disabled={chosen.length !== 2} onClick={() => navigate(`/runs/compare?a=${chosen[0]}&b=${chosen[1]}`)}>
          <GitCompareArrows aria-hidden className="size-4" /> {t('Compare')}
        </Button>
      </section>
      <RunQueueCard />
    </Page>
  );
}
