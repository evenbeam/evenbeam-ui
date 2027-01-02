import { CartesianGrid, Label, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { ModelName } from '../agent/ModelPlace';
import { Table, Td, Term, Th } from '../components/ui';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { score } from './format';
import type { RagRow } from './types';

/** All figures of each way, and quality against time. */
export function RagNumbers({ rows, best }: { rows: RagRow[]; best: string | null }) {
  return (
    <div className="flex flex-col gap-5">
      <RagLeaderboard rows={rows} best={best} />
      <TradeOffChart rows={rows} />
    </div>
  );
}

function RagLeaderboard({ rows, best }: { rows: RagRow[]; best: string | null }) {
  return (
      <Table>
        <thead>
          <tr>
            <Th>{t('Model')}</Th>
            <Th>{t('Chunk / overlap')}</Th>
            <Th>
              <Term name="faithfulness">{t('Faithfulness')}</Term>
            </Th>
            <Th>{t('Relevance')}</Th>
            <Th>
              <Term name="p95">p50 / p95</Term>
            </Th>
            <Th>
              <Term name="judge">{t('Judge p50 / p95 · tokens')}</Term>
            </Th>
            <Th>
              <Term name="pareto">{t('Pareto')}</Term>
            </Th>
          </tr>
        </thead>
        <tbody>
          {[...rows]
            .sort((a, b) => b.quality - a.quality)
            .map((row) => (
              <tr key={row.run_name} className={cn(row.run_name === best && 'bg-primary-900/20')}>
                <Td>
                  <ModelName name={row.model} />
                </Td>
                <Td>
                  {row.chunk_size} / {row.chunk_overlap}
                </Td>
                <Td>{score(row.avg_faithfulness)}</Td>
                <Td>{score(row.avg_relevance)}</Td>
                <Td>
                  {formatSeconds(row.latency_p50)} / {formatSeconds(row.latency_p95)}
                </Td>
                <Td>
                  {row.judge_calls ? (
                    <span title={t('{0} · {1} calls', row.judge_model, row.judge_calls)}>
                      {formatSeconds(row.judge_latency_p50 ?? 0)} / {formatSeconds(row.judge_latency_p95 ?? 0)} ·{' '}
                      {((row.judge_prompt_tokens ?? 0) + (row.judge_completion_tokens ?? 0)).toLocaleString()}
                    </span>
                  ) : (
                    '—'
                  )}
                </Td>
                <Td>{row.pareto ? t('yes') : '—'}</Td>
              </tr>
            ))}
        </tbody>
      </Table>
  );
}

function TradeOffChart({ rows }: { rows: RagRow[] }) {
  const points = rows.map((row) => ({ x: row.latency_p95, y: row.quality, name: `${row.model} ${row.chunk_size}/${row.chunk_overlap}`, pareto: row.pareto }));
  return (
    <section aria-label={t('Quality and time')}>
      <h3 className="px-4 text-sm font-semibold text-strong">{t('Quality and time')}</h3>
      <div className="h-72 p-4">
        <ResponsiveContainer>
          <ScatterChart margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
            <CartesianGrid stroke="var(--color-line)" />
            <XAxis type="number" dataKey="x" stroke="var(--color-ink-muted)" tickFormatter={(value: number) => `${value.toFixed(1)} s`}>
              <Label value={t('Latency p95')} position="bottom" fill="var(--color-ink-muted)" />
            </XAxis>
            <YAxis type="number" dataKey="y" domain={[0, 1]} stroke="var(--color-ink-muted)" />
            <Tooltip formatter={(value) => Number(value).toFixed(2)} labelFormatter={() => ''} />
            <Scatter data={points.filter((point) => point.pareto)} fill="var(--color-pass)" name="Pareto" />
            <Scatter data={points.filter((point) => !point.pareto)} fill="var(--color-ink-muted)" name="Other" />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <p className="px-4 text-xs text-ink-muted">{t('Up and to the left is better.')}</p>
    </section>
  );
}
