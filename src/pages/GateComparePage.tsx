import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CompareWindow } from '../agent/CompareWindow';
import { Change } from '../agent/Change';
import { ModelName } from '../agent/ModelPlace';
import { VersionResults } from '../agent/VersionResults';
import { useAgentGates, useGateComparison, useVersions } from '../api/queries';
import type { GateComparison, GateRun } from '../api/types';
import { DiffText } from '../components/DiffText';
import { metricLabel } from '../components/release';
import { Button, Card, CardHeader, EmptyState, ErrorState, InfoBox, Mono, PageHeader, Spinner, Table, Td, Th, VerdictBadge } from '../components/ui';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import type { HeadlineRate } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { formatAgo, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { TriangleAlert } from 'lucide-react';

/** Two gates side by side: the results, then what is different in the versions (canvas: Compare). */
export function GateComparePage() {
  const [params] = useSearchParams();
  const a = Number(params.get('a') ?? 0);
  const b = Number(params.get('b') ?? 0);
  const comparison = useGateComparison(a, b);
  const number = (gate: GateRun) => `v${gate.version.split('@v')[1]}`;
  const found = comparison.data;
  return (
    <Page>
      <PageHeader
        crumb={
          <>
            <Link to="/gates" className="hover:text-ink">
              {t('Gates')}
            </Link>{' '}
            / <span className="text-ink">{t('Compare')}</span>
          </>
        }
        title={found ? t('{0} against {1}', number(found.a), number(found.b)) : t('Compare gates')}
        actions={found && <ChooseOthers key={`${a}-${b}`} comparison={found} />}
      />
      {!a || !b ? (
        <Card>
          <EmptyState title={t('Choose two versions on the page of an agent.')}>
            <Link to="/agents" className="text-link">
              {t('Open Agents')}
            </Link>
          </EmptyState>
        </Card>
      ) : comparison.error ? (
        <ErrorState error={comparison.error} />
      ) : !found ? (
        <Spinner />
      ) : (
        <>
          {found.warning && (
            <div role="alert">
              <InfoBox Icon={TriangleAlert} tone="warn">
                {found.warning}
              </InfoBox>
            </div>
          )}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <GateCard gate={found.a} side={t('From')} />
            <GateCard gate={found.b} side={t('To')} />
          </div>
          <Results a={found.a} b={found.b} names={[number(found.a), number(found.b)]} />
          <Differences comparison={found} names={[number(found.a), number(found.b)]} />
        </>
      )}
    </Page>
  );
}

function ChooseOthers({ comparison }: { comparison: GateComparison }) {
  const [project, rest] = comparison.a.version.split('/');
  const agent = rest.split('@')[0];
  const [open, setOpen] = useState(false);
  const versions = useVersions(project, agent).data;
  const gates = useAgentGates(project, agent).data;
  const list = [...(versions ?? [])].sort((x, y) => y.number - x.number);
  return (
    <>
      <Button disabled={list.length < 2 || !gates} onClick={() => setOpen(true)}>
        {t('Choose others')}
      </Button>
      {open && gates && (
        <CompareWindow versions={list} gates={gates} results={new VersionResults(list, gates)} from={VersionResults.numberOf(comparison.a)} to={VersionResults.numberOf(comparison.b)} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function GateCard({ gate, side }: { gate: GateRun; side: string }) {
  return (
    <Card className="flex items-center gap-4 px-[18px] py-4">
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-xs text-ink-muted">{side}</span>
        <Link to={`/gates/${gate.id}`} className="font-mono text-[15px] break-words text-strong hover:underline">
          {gate.version.split('/')[1]}
        </Link>
        <span className="text-xs text-ink-muted">
          {t('gate #{0}', gate.id)}, {formatAgo(gate.created_at)}
        </span>
      </span>
      <VerdictBadge verdict={gate.verdict} />
    </Card>
  );
}

/** Each rate of both gates on the same scale, and how much it changed. */
function Results({ a, b, names }: { a: GateRun; b: GateRun; names: [string, string] }) {
  const keys = [...new Set([...(a.summary?.rates ?? []), ...(b.summary?.rates ?? [])].map((rate) => rate.name))];
  const read = (gate: GateRun, name: string): HeadlineRate | undefined => {
    const rate = gate.summary?.rates.find((item) => item.name === name);
    return rate && { label: metricLabel(name), rate, check: gate.summary?.checks.find((check) => check.name === name) };
  };
  const start = AccuracyScale.start(keys.flatMap((name) => [read(a, name), read(b, name)]));
  const times = [a.summary?.latency?.p95, b.summary?.latency?.p95];
  if (keys.length === 0 && times.every((time) => time === undefined))
    return (
      <Card>
        <CardHeader title={t('Results')} />
        <EmptyState title={t('The gates have no numbers to compare.')} />
      </Card>
    );
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Results')} note={t('the limit is the red line')} />
      <Table>
        <thead>
          <tr>
            <Th className="pl-[18px]">{t('Check')}</Th>
            <Th className="w-[32%]">{names[0]}</Th>
            <Th className="w-[32%]">{names[1]}</Th>
            <Th>{t('Difference')}</Th>
          </tr>
        </thead>
        <tbody>
          {keys.map((name) => {
            const [before, after] = [read(a, name), read(b, name)];
            const points = before && after ? Math.round((after.rate.proportion - before.rate.proportion) * 100) : undefined;
            return (
              <tr key={name}>
                <Td className="pl-[18px] text-ink">{metricLabel(name)}</Td>
                <Td className="pr-6">
                  <Accuracy rate={before} start={start} none="–" />
                </Td>
                <Td className="pr-6">
                  <Accuracy rate={after} start={start} none="–" />
                </Td>
                <Td className={cn('whitespace-nowrap', points ? (points > 0 ? 'text-done' : 'text-fail') : 'text-ink-muted')}>{points === undefined ? '–' : points === 0 ? t('the same') : Change.points(points)}</Td>
              </tr>
            );
          })}
          {times.some((time) => time !== undefined) && (
            <tr>
              <Td className="py-3 pl-[18px] text-ink">p95</Td>
              {times.map((time, index) => (
                <Td key={index} className="font-mono">
                  {time === undefined ? '–' : formatSeconds(time)}
                </Td>
              ))}
              <Td className={cn('font-mono whitespace-nowrap', timeTone(times))}>{timeChange(times)}</Td>
            </tr>
          )}
        </tbody>
      </Table>
    </Card>
  );
}

function timeChange([a, b]: (number | undefined)[]): string {
  if (a === undefined || b === undefined) return '–';
  const difference = b - a;
  return Math.abs(difference) < 0.005 ? t('the same') : `${difference < 0 ? '-' : '+'}${Math.abs(difference).toFixed(2)} s`;
}

function timeTone([a, b]: (number | undefined)[]): string {
  return a === undefined || b === undefined || Math.abs(b - a) < 0.005 ? 'text-ink-muted' : b < a ? 'text-done' : 'text-fail';
}

const FIELDS: Record<string, string> = { model: t('Model'), 'prompt.version': t('Prompt'), 'prompt.name': t('Prompt name'), 'prompt.system': t('System prompt'), 'prompt.template': t('Template'), judge: t('Judge'), corpus_ref: t('Documents') };

function Differences({ comparison, names }: { comparison: GateComparison; names: [string, string] }) {
  const show = (value: unknown) => (value === undefined || value === null ? '–' : typeof value === 'string' ? value : JSON.stringify(value));
  const { spec } = comparison;
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('What is different')} note={spec.length === 1 ? t('1 setting') : t('{0} settings', spec.length)} />
      {spec.length === 0 ? (
        <EmptyState title={t('The versions have the same spec.')} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th className="pl-[18px]">{t('Setting')}</Th>
              <Th>{names[0]}</Th>
              <Th>{names[1]}</Th>
            </tr>
          </thead>
          <tbody>
            {spec.map((diff) => (
              <tr key={diff.field}>
                <Td className="py-2.5 pl-[18px] align-top text-ink">{FIELDS[diff.field] ?? <Mono>{diff.field}</Mono>}</Td>
                <Td className="w-2/5 align-top">{diff.field === 'model' ? <ModelName name={show(diff.a)} /> : <DiffText side="a" text={show(diff.a)} other={show(diff.b)} />}</Td>
                <Td className="w-2/5 align-top">{diff.field === 'model' ? <ModelName name={show(diff.b)} /> : <DiffText side="b" text={show(diff.b)} other={show(diff.a)} />}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
