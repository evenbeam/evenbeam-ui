import { useState } from 'react';
import type { StepResult } from '../api/types';
import { Pager, SearchBox, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';

/** One question and what the model said to it. */
export interface AnswerRow {
  item_id: string;
  output?: string | null;
  expected?: string | null;
  error?: string | null;
  latency_s?: number | null;
  /** Seconds until a cold model was in memory; not in the latency. */
  load_s?: number;
  steps?: StepResult[];
}

const PAGE = 20;

/** The answers of a model next to the questions, the newest first while it works. */
export function AnswerTable({ rows, questions, live = false }: { rows: AnswerRow[]; /** The text of each question, by its id. */ questions: Map<string, string>; live?: boolean }) {
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const wanted = search.trim().toLowerCase();
  const ordered = live ? [...rows].reverse() : rows;
  const found = ordered.filter((row) => [questions.get(row.item_id), row.output, row.expected, row.error].join(' ').toLowerCase().includes(wanted));
  const expects = rows.some((row) => row.expected);
  const load = Math.max(0, ...rows.map((row) => row.load_s ?? 0));
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {rows.length > PAGE && (
        <SearchBox
          label={t('Search {0} rows', rows.length)}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setOffset(0);
          }}
        />
      )}
      {load > 0 && <p className="text-xs text-ink-muted">{t('The model was not in memory at first. Its load took {0} and is not in these times.', formatSeconds(load))}</p>}
      <div className="max-h-[28rem] overflow-auto">
        <Table aria-label={t('Answers')}>
          <thead>
            <tr>
              <Th>{t('Question')}</Th>
              <Th>{t('Answer')}</Th>
              {expects && <Th>{t('Expected')}</Th>}
              <Th>{t('Time')}</Th>
            </tr>
          </thead>
          <tbody>
            {found.slice(offset, offset + PAGE).map((row, index) => (
              <tr key={`${row.item_id}-${offset + index}`}>
                <Td className="max-w-56 min-w-32 align-top [overflow-wrap:anywhere]">{questions.get(row.item_id) ?? row.item_id}</Td>
                <Td className="max-w-80 min-w-40 align-top [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">
                  {row.error ? <span className="text-fail">{row.error}</span> : row.output}
                  {(row.steps?.length ?? 0) > 1 && <Steps steps={row.steps!} />}
                </Td>
                {expects && <Td className="max-w-48 align-top [overflow-wrap:anywhere]">{row.expected}</Td>}
                <Td className="align-top font-mono text-xs whitespace-nowrap">{row.latency_s == null ? '–' : `${row.latency_s.toFixed(2)} s`}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <Pager offset={offset} limit={PAGE} total={found.length} onChange={setOffset} />
    </div>
  );
}

/** What each step of the agent gave to the next one. */
function Steps({ steps }: { steps: StepResult[] }) {
  return (
    <details className="mt-1.5 text-xs text-ink-muted">
      <summary className="cursor-pointer text-link">{t('{0} steps', steps.length)}</summary>
      <ol className="mt-1 flex flex-col gap-1.5">
        {steps.map((step) => (
          <li key={step.name}>
            <span className="font-semibold text-ink-soft">{step.name}</span>: {step.error ?? step.output}
          </li>
        ))}
      </ol>
    </details>
  );
}
