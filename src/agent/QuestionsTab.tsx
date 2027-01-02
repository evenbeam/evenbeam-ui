import { Check, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useAgentDatasets, useAssetRows, useGateSettings, useRun } from '../api/queries';
import type { Agent, Version } from '../api/types';
import { useAccess } from '../auth/session';
import { ServerText } from '../api/serverText';
import { Button, Card, CardHeader, Chips, EmptyState, ErrorState, Pager, Spinner, StateChip, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { formatPercent } from '../lib/format';
import { cn } from '../lib/utils';
import { AddQuestions } from './AddQuestions';
import { ChooseDataset } from './ChooseDataset';
import { GateAnswers, type GivenAnswer } from './GateAnswers';
import { OwnQuestions } from './OwnQuestions';
import type { VersionResults } from './VersionResults';
import { WhyRows } from './WhyRows';

/** The questions of the gates, and what two versions said to each (canvas: Agent, Datasets). */
export function QuestionsTab({ agent, version, other, results }: { agent: Agent; version: Version; /** The version to read beside it. */ other: Version | undefined; results: VersionResults }) {
  const view = useGateSettings(agent.project, agent.slug);
  const canEdit = useAccess()?.canIn('agent.update', agent.team ?? null, agent.project) ?? false;
  const current = useAgentDatasets(agent.project, agent.slug).data?.versions.find((use) => use.current);
  const [choosing, setChoosing] = useState(false);
  const [adding, setAdding] = useState(false);
  if (view.error) return <ErrorState error={view.error} />;
  if (view.isPending) return <Spinner />;
  const questions = OwnQuestions.of(view.data);
  const warnings = view.data.dataset_warnings ?? [];
  return (
    <>
      <Card role="region" aria-label={t('Questions of this agent')} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-5 py-3.5 text-sm">
        <StateChip tone={questions.warning ? 'wait' : 'good'}>{questions.none ? t('NO QUESTIONS') : t('{0} ROWS', questions.rows)}</StateChip>
        <span role="status" className="flex min-w-52 flex-1 flex-col gap-1 text-strong">
          {questions.warning ?? t('{0}. Enough for a gate that proves {1}.', questions.dataset, formatPercent(view.data.settings.rates?.match ?? view.data.suite_rates?.match ?? view.data.strictest, 0))}
          {questions.few && <WhyRows questions={questions} />}
          {warnings.map((text) => (
            <span key={text} className="text-[13px] text-warn">
              {ServerText.say(text)}
            </span>
          ))}
        </span>
        {canEdit && (
          <span className="flex flex-wrap gap-2">
            <Button onClick={() => setChoosing(true)}>{questions.none ? t('Use a dataset') : t('Use another dataset')}</Button>
            <Button variant={questions.warning ? 'primary' : 'secondary'} onClick={() => setAdding(true)}>
              <Plus aria-hidden className="size-4" /> {t('Add questions')}
            </Button>
          </span>
        )}
      </Card>
      {adding && (
        <AddQuestions
          agent={agent}
          questions={questions}
          asset={current?.asset_id ?? null}
          onOther={() => {
            setAdding(false);
            setChoosing(true);
          }}
          onClose={() => setAdding(false)}
        />
      )}
      {choosing && <ChooseDataset agent={agent} settings={view.data} onClose={() => setChoosing(false)} />}
      {!questions.none && current && <Answers key={`${version.number}-${other?.number}`} version={version} other={other} results={results} asset={current.asset_id ?? null} number={current.number ?? null} />}
    </>
  );
}

type Filter = 'all' | 'wrong' | 'changed';
const PAGE = 15;

interface Row {
  id: string;
  question: string;
  expected: string;
  first?: GivenAnswer;
  second?: GivenAnswer;
}

function Answers({ version, other, results, asset, number }: { version: Version; other: Version | undefined; results: VersionResults; asset: number | null; number: number | null }) {
  const first = useRun(results.measured(version.number)?.run_id);
  const second = useRun(other && results.measured(other.number)?.run_id);
  const measured = Boolean(results.measured(version.number)?.run_id);
  // Before the first gate the rows of the dataset are all there is.
  const plain = useAssetRows(measured ? null : asset, number);
  const [filter, setFilter] = useState<Filter>('all');
  const [offset, setOffset] = useState(0);
  const mine = first.data ? GateAnswers.of(first.data) : undefined;
  const theirs = second.data ? GateAnswers.of(second.data) : undefined;
  const all: Row[] = mine
    ? [...mine].map(([id, answer]) => ({ id, question: answer.question, expected: answer.expected, first: answer, second: theirs?.get(id) }))
    : (plain.data?.rows ?? []).map((row, index) => {
        const fields = row as Record<string, unknown>;
        const [question, ...rest] = Object.entries(fields).filter(([name]) => name !== 'id');
        return { id: String(fields.id ?? index + 1), question: String(question?.[1] ?? ''), expected: String(rest.at(-1)?.[1] ?? '') };
      });
  const groups: Record<Filter, Row[]> = {
    all,
    wrong: all.filter((row) => row.first?.right === false),
    changed: all.filter((row) => row.first && row.second && row.first.said !== row.second.said),
  };
  const rows = groups[filter];
  const error = first.error ?? plain.error;
  if (error) return <ErrorState error={error} />;
  if ((measured && first.isPending) || (!measured && plain.isLoading)) return <Spinner />;
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={t('Questions and answers')}
        actions={
          mine && (
            <Chips<Filter>
              label={t('Show')}
              value={filter}
              onChange={(value) => {
                setFilter(value);
                setOffset(0);
              }}
              options={[
                { value: 'all', label: t('All {0}', all.length) },
                { value: 'wrong', label: t('v{0} wrong {1}', version.number, groups.wrong.length) },
                ...(theirs ? [{ value: 'changed' as const, label: t('Changed from v{0} {1}', other!.number, groups.changed.length) }] : []),
              ]}
            />
          )
        }
      />
      {rows.length === 0 ? (
        <EmptyState title={t('No question here.')} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th className="pl-[18px]">{t('Question')}</Th>
              <Th>{t('Expected')}</Th>
              {mine && <Th>{t('v{0} said', version.number)}</Th>}
              {theirs && <Th>{t('v{0} said', other!.number)}</Th>}
              {mine && <Th>v{version.number}</Th>}
            </tr>
          </thead>
          <tbody>
            {rows.slice(offset, offset + PAGE).map((row) => (
              <tr key={row.id}>
                <Td className="max-w-xl min-w-52 py-2.5 pl-[18px] break-words text-ink">{row.question || row.id}</Td>
                <Td className="max-w-56 break-words">{row.expected || '–'}</Td>
                {mine && <Said answer={row.first} />}
                {theirs && <Said answer={row.second} />}
                {mine && (
                  <Td className="whitespace-nowrap">
                    {row.first?.right === undefined ? (
                      '–'
                    ) : row.first.right ? (
                      <span className="flex items-center gap-1.5">
                        <Check aria-hidden className="size-4 text-done" /> {t('Right')}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-ink">
                        <X aria-hidden className="size-4 text-fail-bar" /> {t('Wrong')}
                      </span>
                    )}
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {rows.length > PAGE && (
        <div className="border-t border-line px-[18px] py-2.5">
          <Pager offset={offset} limit={PAGE} total={rows.length} onChange={setOffset} />
        </div>
      )}
    </Card>
  );
}

function Said({ answer }: { answer: GivenAnswer | undefined }) {
  return (
    <Td className="max-w-56 break-words">
      <span className="line-clamp-2" title={answer?.said}>
        {answer?.said || '–'}
      </span>
    </Td>
  );
}
