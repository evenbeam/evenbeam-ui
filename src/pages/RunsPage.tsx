import { ListChecks, Rocket, Workflow } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useRuns, useSavedWorkflows, useSystemStatus } from '../api/queries';
import type { RunSummary } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, Chips, EmptyState, ErrorState, IntervalLine, Menu, Mono, PageHeader, Pager, Progress, SelectInput, Spinner, Table, Td, Th, type MenuItem } from '../components/ui';
import { useAccess } from '../auth/session';
import { Page } from '../layout/AppShell';
import { formatAgo, formatPercent, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { QueuePlace } from '../runs/QueuePlace';
import { RunQueueCard } from '../runs/RunQueueCard';
import { RunControls } from '../runs/RunControls';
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

const FILTERS = ['', 'running', 'paused', 'succeeded', 'failed', 'stopped'] as const;
type Filter = (typeof FILTERS)[number];
const FILTER_LABEL: Record<Filter, string> = { '': t('All'), running: t('Running'), paused: t('Paused'), succeeded: t('Done'), failed: t('Failed'), stopped: t('Stopped') };

/** Every run of a workflow in one table; two chosen runs open the compare page (canvas: Runs). */
export function RunsPage() {
  const [params, setParams] = useSearchParams();
  const workflowId = params.get('workflow') ? Number(params.get('workflow')) : null;
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState<Filter>('');
  const runs = useRuns(workflowId, offset, PAGE, state || null);
  const workflows = useSavedWorkflows();
  const system = useSystemStatus();
  const [chosen, setChosen] = useState<string[]>([]);
  const navigate = useNavigate();
  const canVersion = useAccess()?.can('version.create') ?? false;
  const toggle = (id: string) => setChosen((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-2)));
  const queue = system.data?.runs;
  return (
    <Page>
      <PageHeader
        title={t('Runs')}
        actions={
          queue && (
            <span className="flex items-center gap-2 text-[13px] text-ink-muted">
              <span aria-hidden className={cn('size-2 rounded-full', queue.running > 0 ? 'bg-done' : 'bg-ink-muted')} />
              {t('{0} running, {1} waiting', queue.running, queue.waiting)}
            </span>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <Chips
          label={t('State')}
          value={state}
          onChange={(value) => {
            setState(value);
            setOffset(0);
          }}
          options={FILTERS.map((value) => ({ value, label: FILTER_LABEL[value] }))}
        />
        <span className="flex-1" />
        <span className="flex items-center gap-2.5 text-[13px] text-ink-muted">
          {t('Workflow')}
          <SelectInput
            label={t('Workflow')}
            className="w-52"
            value={workflowId ?? ''}
            onChange={(event) => {
              setChosen([]);
              setOffset(0);
              setParams(event.target.value ? { workflow: event.target.value } : {});
            }}
          >
            <option value="">{t('All')}</option>
            {(workflows.data ?? []).map((workflow) => (
              <option key={workflow.id} value={workflow.id}>
                {workflow.name}
              </option>
            ))}
          </SelectInput>
        </span>
      </div>
      {runs.error ? (
        <ErrorState error={runs.error} />
      ) : runs.isPending ? (
        <Spinner />
      ) : runs.data.total === 0 ? (
        <Card>{state ? <EmptyState title={t('No run matches the filter.')} /> : <EmptyState title={t('No runs yet.')}>{t('Run a workflow in Studio. Save it first to see its runs here by workflow.')}</EmptyState>}</Card>
      ) : (
        <Card className="overflow-hidden">
          <Table aria-label={t('Runs')}>
            <thead>
              <tr>
                <Th>{t('Workflow')}</Th>
                <Th>{t('State')}</Th>
                <Th className="w-1/4">{t('Result')}</Th>
                <Th>{t('Time')}</Th>
                <Th>{t('Started by')}</Th>
                <Th>
                  <span className="sr-only">{t('Actions')}</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {runs.data.runs.map((run) => (
                <RunRow key={run.id} run={run} chosen={chosen.includes(run.id)} canVersion={canVersion} onToggle={() => toggle(run.id)} />
              ))}
            </tbody>
          </Table>
          {chosen.length > 0 && (
            <div role="region" aria-label={t('Chosen runs')} className="eb-pop flex flex-wrap items-center gap-3 border-t border-line bg-raised px-[18px] py-3">
              <span className="font-semibold text-strong">{chosen.length === 1 ? t('1 run chosen') : t('{0} runs chosen', chosen.length)}</span>
              {chosen.length === 1 && <span className="text-[13px] text-ink-muted">{t('Choose one more to compare.')}</span>}
              <span className="flex-1" />
              <Button size="sm" variant="ghost" onClick={() => setChosen([])}>
                {t('Clear')}
              </Button>
              <Button size="sm" variant="primary" disabled={chosen.length !== 2} onClick={() => navigate(`/runs/compare?a=${chosen[0]}&b=${chosen[1]}`)}>
                {t('Compare')}
              </Button>
            </div>
          )}
        </Card>
      )}
      <Pager offset={offset} limit={PAGE} total={runs.data?.total ?? 0} onChange={setOffset} />
      <RunQueueCard />
    </Page>
  );
}

function RunRow({ run, chosen, canVersion, onToggle }: { run: RunSummary; chosen: boolean; canVersion: boolean; onToggle: () => void }) {
  const navigate = useNavigate();
  const pill = (run.status === 'succeeded' && VERDICTS[run.verdict ?? '']) || PILL[run.status];
  const short = run.id.slice(0, 8);
  const open = run.status === 'queued' || run.status === 'running' || run.status === 'paused';
  const items: MenuItem[] = [
    ...(run.gate_id ? [{ label: t('Open gate #{0}', run.gate_id), Icon: ListChecks, onSelect: () => navigate(`/gates/${run.gate_id}`) }] : []),
    ...(canVersion && run.status === 'succeeded' ? [{ label: t('Create a version'), Icon: Rocket, onSelect: () => navigate(`/runs/${run.id}/version`) }] : []),
    ...(open ? [{ label: t('Open in Studio'), Icon: Workflow, onSelect: () => navigate(`/studio?run=${run.id}`) }] : []),
  ];
  return (
    <tr className={cn(chosen && 'bg-run-bg/30')}>
      <Td>
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" aria-label={t('Choose run {0}', short)} checked={chosen} onChange={onToggle} className="size-4 accent-primary-500" />
          <span className="min-w-0">
            <span className="block truncate font-semibold text-strong">{(run.workflow_version ?? run.workflow_name).replace('@', ' ')}</span>
            <span className="text-xs text-ink-muted">
              <Mono className="text-xs">{short}</Mono>
              {run.started_from ? <> · <TryOf version={run.started_from} /></> : !run.workflow_version && !run.gate_id && <> · {t('not saved')}</>}
            </span>
          </span>
        </label>
      </Td>
      <Td className="whitespace-nowrap">
        <span className={cn('rounded-full px-2.5 py-[3px] text-[11px] font-bold', pill.className)}>{pill.label}</span>
        {open && run.total ? <span className="ml-2 text-xs text-ink-muted">{t('{0} of {1}', run.answered ?? 0, run.total)}</span> : null}
      </Td>
      <Td>
        <Result run={run} name={short} />
      </Td>
      <Td className="whitespace-nowrap">{run.finished_at ? formatSeconds((Date.parse(run.finished_at) - Date.parse(run.created_at)) / 1000) : '–'}</Td>
      <Td className="text-ink-muted">{run.started_by ? t('{0}, {1}', run.started_by, formatAgo(run.created_at)) : formatAgo(run.created_at)}</Td>
      <Td>
        <span className="flex items-center justify-end gap-1.5">
          {open ? (
            <RunControls runId={run.id} project={run.project ?? ''} status={run.status} name={short} stopLabel={t('Stop run {0}', short)} />
          ) : (
            <Link to={`/studio?run=${run.id}`} aria-label={t('Open run {0} in Studio', short)} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary)}>
              {t('Open')}
            </Link>
          )}
          <Menu label={t('More for run {0}', short)} items={items} />
        </span>
      </Td>
    </tr>
  );
}

/** What came out of the run, or why nothing did. */
function Result({ run, name }: { run: RunSummary; name: string }) {
  if (run.status === 'queued') return <QueuePlace runId={run.id} />;
  if (run.status === 'running' || run.status === 'paused') return <Progress value={run.total ? (run.answered ?? 0) / run.total : 0} tone={run.status === 'running' ? 'run' : 'nd'} label={t('Run {0}: {1}', name, PILL[run.status].label)} />;
  if (run.status === 'failed') return <span className="break-words text-fail">{run.problem ?? t('stopped with an error')}</span>;
  if (run.status === 'stopped') return <span className="text-ink-muted">{run.total ? t('{0} of {1} answers, no verdict', run.answered ?? 0, run.total) : t('no verdict')}</span>;
  const { figure } = run;
  if (!figure) return <span className="text-ink-muted">{t('no gate in it')}</span>;
  return (
    <span className="flex max-w-80 flex-col gap-1">
      <IntervalLine
        lower={figure.lower}
        upper={figure.upper}
        point={figure.proportion}
        threshold={figure.threshold}
        min={Math.max(0, Math.min(figure.lower, figure.threshold ?? 1) - 0.15)}
        tone={figure.verdict === 'PASS' ? 'pass' : figure.verdict === 'FAIL' ? 'fail' : 'nd'}
        label={t('{0} to {1}', formatPercent(figure.lower, 0), formatPercent(figure.upper, 0))}
      />
      <span className="text-xs text-ink-muted">
        <b className="font-semibold text-ink">{formatPercent(figure.proportion, 0)}</b> {figure.threshold == null ? t('sure of {0}', formatPercent(figure.lower, 0)) : t('sure of {0}, limit {1}', formatPercent(figure.lower, 0), formatPercent(figure.threshold, 0))}
      </span>
    </span>
  );
}
