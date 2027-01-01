import { Link, useSearchParams } from 'react-router';
import { useRunComparison } from '../api/queries';
import type { RunComparison, RunSummary } from '../api/types';
import { DiffText } from '../components/DiffText';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, CardHeader, EmptyState, ErrorState, PageHeader, Spinner, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { CompareTable } from '../runs/CompareTable';
import { RunWords } from '../runs/RunWords';

/** Two runs side by side, in the order of the gate comparison: results, then what is different (canvas: Compare runs). */
export function RunComparePage() {
  const [params] = useSearchParams();
  const a = params.get('a') ?? '';
  const b = params.get('b') ?? '';
  const comparison = useRunComparison(a, b);
  const found = comparison.data;
  return (
    <Page>
      <PageHeader
        crumb={
          <>
            <Link to="/runs" className="hover:text-ink">
              {t('Runs')}
            </Link>{' '}
            / <span className="text-ink">{t('Compare')}</span>
          </>
        }
        title={found ? RunWords.pair(found.a, found.b) : t('Compare runs')}
        actions={
          <Link to="/runs" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
            {t('Choose others')}
          </Link>
        }
      />
      {!a || !b ? (
        <Card>
          <EmptyState title={t('Choose two runs on the Runs page.')}>
            <Link to="/runs" className="text-link">
              {t('Open Runs')}
            </Link>
          </EmptyState>
        </Card>
      ) : comparison.error ? (
        <ErrorState error={comparison.error} />
      ) : !found ? (
        <Spinner />
      ) : (
        <>
          <Results comparison={found} />
          <Differences comparison={found} />
        </>
      )}
    </Page>
  );
}

function Results({ comparison }: { comparison: RunComparison }) {
  const [a, b] = comparison.duration_s;
  const time = { node_id: '', metric: 'run_time_s', a: a === null ? null : { value: a }, b: b === null ? null : { value: b } };
  const metrics = [...comparison.metrics, ...(a === null && b === null ? [] : [time])];
  const name = (run: RunSummary) => (
    <Link to={`/studio?run=${run.id}`} className="hover:text-ink hover:underline">
      {RunWords.version(run)}, {formatAgo(run.created_at)}
    </Link>
  );
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Results')} />
      {metrics.length === 0 ? <EmptyState title={t('The runs have no numbers to compare.')} /> : <CompareTable metrics={metrics} names={[name(comparison.a), name(comparison.b)]} />}
    </Card>
  );
}

function Differences({ comparison }: { comparison: RunComparison }) {
  const { settings, only_a, only_b } = comparison;
  const show = (value: unknown) => (value === undefined || value === null ? '–' : typeof value === 'string' ? value : JSON.stringify(value));
  const count = settings.length + only_a.length + only_b.length;
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('What is different')} note={count === 1 ? t('1 setting') : t('{0} settings', count)} />
      {count === 0 ? (
        <EmptyState title={t('The nodes have the same settings.')} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t('Setting')}</Th>
              <Th>{RunWords.version(comparison.a)}</Th>
              <Th>{RunWords.version(comparison.b)}</Th>
            </tr>
          </thead>
          <tbody>
            {settings.map((diff) => (
              <tr key={`${diff.node_id}/${diff.field}`}>
                <Td className="align-top">
                  <span className="block text-ink">{diff.field}</span>
                  <span className="text-xs text-ink-muted">{diff.node_id}</span>
                </Td>
                <Td className="w-2/5 align-top">
                  <DiffText side="a" text={show(diff.a)} other={show(diff.b)} />
                </Td>
                <Td className="w-2/5 align-top">
                  <DiffText side="b" text={show(diff.b)} other={show(diff.a)} />
                </Td>
              </tr>
            ))}
            {[...only_a.map((node) => [node, t('there'), '–']), ...only_b.map((node) => [node, '–', t('there')])].map(([node, first, second]) => (
              <tr key={node}>
                <Td className="text-ink">{node}</Td>
                <Td>{first}</Td>
                <Td>{second}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
