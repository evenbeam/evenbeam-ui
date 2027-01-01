import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { StepBar } from '../agent/StepBar';
import { useAgents, useSuite, useSuites } from '../api/queries';
import type { SuiteDetail } from '../api/types';
import { metricLabel, thresholdRule } from '../components/release';
import { Button, Card, CardHeader, Chips, EmptyState, ErrorState, PageHeader, Spinner, type Fact, Facts } from '../components/ui';
import { CheckPicture } from '../gates/CheckPicture';
import { CHECKS } from '../gates/checks';
import { Limits } from '../gates/Limits';
import { NewSuiteWindow } from '../gates/NewSuiteWindow';
import { OwnSuites } from '../gates/OwnSuites';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { useWritableProjects } from '../projects/ProjectContext';

/** The gate catalog: the order of a gate, the checks of each suite and the own gates (canvas: Gate catalog). */
export function SuitesPage() {
  const [params, setParams] = useSearchParams();
  const suites = useSuites();
  const name = params.get('name') ?? suites.data?.[0] ?? null;
  const detail = useSuite(name);
  const writable = useWritableProjects('version.create');
  const [making, setMaking] = useState(false);
  return (
    <Page>
      <PageHeader
        crumb={
          <>
            <Link to="/gates" className="hover:text-ink">
              {t('Gates')}
            </Link>{' '}
            / <span className="text-ink">{t('Catalog')}</span>
          </>
        }
        title={t('Gate catalog')}
        actions={
          <>
            {suites.data && suites.data.length > 0 && name && (
              <Chips label={t('Suite')} value={name} onChange={(value) => setParams({ name: value })} options={suites.data.map((item) => ({ value: item, label: item }))} />
            )}
            {writable.length > 0 && detail.data && (
              <Button variant="primary" onClick={() => setMaking(true)}>
                <Plus aria-hidden className="size-4" /> {t('Make your own from {0}', detail.data.name)}
              </Button>
            )}
          </>
        }
      />
      {making && detail.data && <NewSuiteWindow detail={detail.data} projects={writable} onClose={() => setMaking(false)} />}
      {suites.error ? (
        <ErrorState error={suites.error} />
      ) : suites.isPending ? (
        <Spinner />
      ) : suites.data.length === 0 ? (
        <Card>
          <EmptyState title={t('No suites.')}>{t('Add a suite file to the suites folder of studio-core.')}</EmptyState>
        </Card>
      ) : detail.error ? (
        <ErrorState error={detail.error} />
      ) : detail.data ? (
        <SuiteView key={detail.data.name} detail={detail.data} />
      ) : (
        <Spinner />
      )}
    </Page>
  );
}

function SuiteView({ detail }: { detail: SuiteDetail }) {
  const { suite } = detail;
  const agents = (useAgents().data ?? []).filter((agent) => agent.type === suite.name);
  const checks = Object.entries(suite.checks).filter(([, value]) => value !== null && value !== undefined) as [string, Record<string, unknown>][];
  const [picked, setPicked] = useState<string | undefined>((checks.find(([key]) => key === 'match') ?? checks[0])?.[0]);
  const chosen = checks.find(([key]) => key === picked);
  const named = `${suite.name}@${suite.version}`;
  const fields = [...(suite.dataset.fields ?? []), ...(suite.dataset.expected_field ? [suite.dataset.expected_field] : [])].join(', ');
  const facts: Fact[] = [
    { name: t('Dataset fields'), value: suite.scorer ? t('{0}, scored by {1}', fields, suite.scorer.name) : fields },
    { name: t('Fewest rows'), value: t('{0} for a gate with these limits', Limits.rows(Limits.of(suite, null))) },
    { name: t('At the same time'), value: suite.concurrency === 1 ? t('1 call') : t('{0} calls', suite.concurrency) },
  ];
  return (
    <>
      <Card className="px-5 py-[18px]">
        <StepBar
          label={t('The order of a gate')}
          steps={[
            { name: t('Rows'), note: t('questions with known answers'), tone: 'done' },
            { name: t('Answers'), note: suite.reruns > 1 ? t('each row {0} times', suite.reruns) : t('each row once'), tone: 'done' },
            { name: t('Checks'), note: t('{0} read the same answers', checks.length), tone: 'done' },
            { name: t('Verdict'), note: t('all pass: PASS'), tone: 'done' },
          ]}
        />
      </Card>
      <div className="grid items-stretch gap-3.5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="overflow-hidden">
          <CardHeader title={t('Checks of {0}', named)} note={agents.length > 0 ? t('built in, used by {0}', agents.slice(0, 3).map((agent) => agent.slug).join(', ')) : t('built in')} />
          <ul aria-label={t('Checks')}>
            {checks.map(([key, value]) => (
              <li key={key} className="border-t border-line">
                <button type="button" aria-pressed={key === picked} onClick={() => setPicked(key)} className={cn('flex min-h-[55px] w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-[18px] py-2 text-left', key === picked ? 'bg-raised/70' : 'hover:bg-raised/40')}>
                  <span className="flex min-w-48 flex-1 flex-col gap-px">
                    <span className="text-sm font-semibold text-strong">{metricLabel(key)}</span>
                    {CHECKS[key] && <span className="text-[13px] text-ink-muted">{CHECKS[key].ask}</span>}
                  </span>
                  <span className="font-mono text-xs text-link">{thresholdRule(value)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        {chosen && (
          <Card key={chosen[0]} role="region" aria-label={metricLabel(chosen[0])} className="flex flex-col gap-4 px-[18px] py-[15px]">
            <h2 className="text-sm font-semibold text-strong">{metricLabel(chosen[0])}</h2>
            <CheckPicture name={chosen[0]} limit={typeof chosen[1].min_ci_lower === 'number' ? chosen[1].min_ci_lower : undefined} />
            {CHECKS[chosen[0]] && <p className="text-[13px] text-ink-muted">{CHECKS[chosen[0]].fails}</p>}
          </Card>
        )}
      </div>
      <Card className="overflow-hidden">
        <CardHeader title={t('What {0} uses', named)} />
        <div className="border-t border-line">
          <Facts plain facts={facts} />
        </div>
        {suite.json_schema && (
          <details className="border-t border-line px-[18px] py-3 text-[13px]">
            <summary className="cursor-pointer text-ink">{t('JSON Schema of the output')}</summary>
            <pre className="mt-2 overflow-x-auto font-mono text-xs text-ink-soft">{JSON.stringify(suite.json_schema, null, 2)}</pre>
          </details>
        )}
      </Card>
      <OwnSuites />
    </>
  );
}
