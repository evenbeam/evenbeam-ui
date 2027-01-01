import { ModelName } from '../agent/ModelPlace';
import { useObservability } from '../api/queries';
import type { LatencyRow, ObservabilityReport } from '../api/types';
import { Kpi } from '../components/release';
import { Card, CardHeader, EmptyState, ErrorState, Facts, Mono, PageHeader, Spinner, Table, Td, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { HourBars } from '../operate/HourBars';
import { formatSeconds } from '../lib/format';
import { t } from '../i18n';

function seconds(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  // Gateway overhead is a few milliseconds.
  return value < 0.1 ? `${(value * 1000).toFixed(1)} ms` : formatSeconds(value);
}

/** Gateway figures as cards and bars (canvas: Observability). */
export function ObservabilityPage() {
  const report = useObservability();
  const hours = report.data?.hours ?? [];
  return (
    <Page>
      <PageHeader
        title={t('Usage')}
        description={report.data && !report.data.platform ? t('The model calls of your projects in the last {0} days.', report.data.days) : undefined}
        actions={report.data?.platform && report.data.reachable && <span className="text-[13px] text-ink-muted">{report.data.window === '24h' ? t('last 24 hours') : report.data.window}</span>}
      />
      {report.error ? (
        <ErrorState error={report.error} />
      ) : report.isPending ? (
        <Spinner />
      ) : !report.data.platform ? (
        <>
          <HourBars hours={report.data.hours} />
          <ProjectUse report={report.data} />
          <p className="text-[13px] text-ink-muted">{t('The numbers of the whole platform are for admins and auditors.')}</p>
        </>
      ) : !report.data.reachable || !report.data.totals ? (
        <>
          <Card>
            <EmptyState title={t('The gateway does not answer.')}>{t('Start the platform with make up. Numbers appear after the first model call.')}</EmptyState>
          </Card>
          <ProjectUse report={report.data} />
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
            <Kpi label={t('Requests')} value={report.data.totals.n.toLocaleString()} hint={<Spark values={hours.map((hour) => hour.requests)} />} />
            <Kpi label={t('Usual time, p50')} value={seconds(report.data.totals.p50_s)} hint={t('half of the calls are faster')} />
            <Kpi label={t('Slow, p95')} value={seconds(report.data.totals.p95_s)} hint={t('95% of the calls are faster')} help="p95" />
            <Kpi label={t('Tokens')} value={compact(report.data.rows.reduce((sum, row) => sum + row.tokens, 0))} hint={<Spark values={hours.map((hour) => hour.tokens)} />} />
            <Kpi label={t('Refused')} value={report.data.totals.rejected} hint={report.data.rejections.length ? report.data.rejections.map((item) => `${item.reason} (${item.key})`).join(', ') : t('nothing was refused')} />
          </div>
          <div className="grid items-stretch gap-3.5 lg:grid-cols-[3fr_2fr]">
            <HourBars hours={report.data.hours} />
            <Card className="overflow-hidden">
              <CardHeader title={t('Gateway and queue')} />
              <div className="px-[18px] pb-[18px]">
                <Facts
                  facts={[
                    { name: t('Gateway adds'), value: t('{0}, p95', seconds(report.data.totals.overhead_p95_s)) },
                    { name: t('Wait in the queue'), value: t('{0}, p95', seconds(report.data.totals.queue_wait_p95_s)) },
                    ...(report.data.runs ? [{ name: t('Runs'), value: t('{0} running, {1} waiting', report.data.runs.running, report.data.runs.waiting) }] : []),
                  ]}
                />
              </div>
            </Card>
          </div>
          <Card className="overflow-hidden">
            <CardHeader title={t('By key and model')} />
            {report.data.rows.length === 0 ? <EmptyState title={t('No model calls yet.')}>{t('Run a gate or a lab: each call through the gateway is counted here.')}</EmptyState> : <Keys rows={report.data.rows} />}
          </Card>
          <ProjectUse report={report.data} />
        </>
      )}
    </Page>
  );
}

/** The requests and tokens of the projects that the user can open. */
function ProjectUse({ report }: { report: ObservabilityReport }) {
  return (
    <Card className="overflow-hidden">
      <h2 className="px-5 pt-[18px] pb-2 text-[15px] font-semibold text-strong">{t('Your projects, last {0} days', report.days)}</h2>
      {report.projects.length === 0 ? (
        <EmptyState title={t('No model calls yet.')}>{t('Run a gate or try an agent: its requests and tokens appear here.')}</EmptyState>
      ) : (
        <Table aria-label={t('Model use of your projects')}>
          <thead>
            <tr>
              <Th>{t('Project')}</Th>
              <Th className="text-right">{t('Requests')}</Th>
              <Th className="text-right">{t('Tokens')}</Th>
            </tr>
          </thead>
          <tbody>
            {report.projects.map((use) => (
              <tr key={use.project}>
                <Td>
                  <Mono className="font-semibold text-strong">{use.project}</Mono>
                </Td>
                <Td className="text-right font-mono">{use.requests.toLocaleString()}</Td>
                <Td className="text-right font-mono">{compact(use.tokens)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

function compact(value: number): string {
  return value >= 1000 ? `${(value / 1000).toFixed(value >= 100_000 ? 0 : 1)} k` : String(value);
}

/** The times of each key with each model; the bar is the p95, on one scale for every row. */
function Keys({ rows }: { rows: LatencyRow[] }) {
  const top = Math.max(...rows.map((row) => row.p95_s ?? 0), 0.001);
  return (
    <Table aria-label={t('By key and model')}>
      <thead>
        <tr>
          <Th>{t('Key')}</Th>
          <Th>{t('Model')}</Th>
          <Th>{t('Requests')}</Th>
          <Th>p50</Th>
          <Th className="w-1/3">p95</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={`${row.key}-${row.model}`} title={t('p99 {0}, first token {1}', seconds(row.p99_s), seconds(row.ttft_p95_s))}>
            <Td>
              <Mono>{row.key || '–'}</Mono>
            </Td>
            <Td>
              <ModelName name={row.model} />
            </Td>
            <Td className="tabular-nums">{row.n.toLocaleString()}</Td>
            <Td className="whitespace-nowrap tabular-nums">{seconds(row.p50_s)}</Td>
            <Td>
              <span className="flex items-center gap-3">
                <span aria-hidden className="h-1.5 flex-1 rounded-[3px] bg-track">
                  <span className="eb-art-grow block h-1.5 rounded-[3px] bg-primary-500" style={{ width: `${((row.p95_s ?? 0) / top) * 100}%` }} />
                </span>
                <span className="w-16 text-right whitespace-nowrap tabular-nums">{seconds(row.p95_s)}</span>
              </span>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/** The hours of the day as a small line. */
function Spark({ values }: { values: number[] }) {
  const most = Math.max(...values, 0);
  if (values.length < 2 || most === 0) return null;
  const points = values.map((value, at) => `${(at / (values.length - 1)) * 120},${22 - (value / most) * 20}`).join(' ');
  return (
    <svg aria-hidden viewBox="0 0 120 24" preserveAspectRatio="none" className="mt-1 h-6 w-full text-primary-500">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
