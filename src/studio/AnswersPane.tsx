import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { Facts, Modal, Pager, Table, Td, Th, type Fact } from '../components/ui';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { PanelSplit } from './StudioPanel';
import type { AskedQuestion, RunAnswers } from './RunAnswers';

const PAGE = 4;
/** More dots than this say nothing more. */
const MOST = 200;

/** Every question of the run as a dot, in its order: right, wrong, asked now or still to come. */
export function QuestionDots({ answers, working, onPick }: { answers: RunAnswers; working: boolean; onPick: (question: AskedQuestion) => void }) {
  const { list, total } = answers;
  const shown = Math.min(MOST, Math.max(total, list.length));
  return (
    <div aria-label={t('{0} of {1} answers', list.length, total)} role="group" className="flex flex-wrap gap-[5px]">
      {Array.from({ length: shown }, (_, index) => {
        const item = list[index];
        if (!item) return <span key={index} className={cn('size-3 rounded-[3px]', working && index === list.length ? 'animate-pulse bg-primary-500' : 'bg-track')} />;
        return (
          <button
            key={index}
            type="button"
            title={item.question}
            aria-label={item.right === false ? t('Wrong: {0}', item.question) : item.question}
            onClick={() => onPick(item)}
            style={{ animationDelay: `${Math.min(index * 9, 700)}ms` }}
            className={cn('eb-enter size-3 cursor-pointer rounded-[3px] transition-transform hover:scale-150', item.right === undefined ? 'bg-primary-500' : item.right ? 'bg-pass-bar' : 'bg-fail-bar')}
          />
        );
      })}
    </div>
  );
}

/** The answers as they come, the newest first while the run works (canvas: Studio). */
export function AnswersPane({ answers, working, stopped }: { answers: RunAnswers; working: boolean; /** Why no more answers come. */ stopped?: { title: string; line: string } }) {
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<AskedQuestion | null>(null);
  const rows = working ? [...answers.list].reverse() : answers.list;
  const at = Math.min(offset, Math.max(0, rows.length - 1));
  const { right } = answers;
  return (
    <>
      <PanelSplit
        left={
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-xl font-semibold text-strong">{stopped?.title ?? (right === undefined ? t('{0} of {1} answers', answers.list.length, answers.total) : t('{0} of {1} right', right, answers.list.length))}</h3>
              {!stopped && <span className="text-xs text-ink-muted">{t('a click opens the question')}</span>}
            </div>
            {stopped && <p className="text-[13px] text-ink-muted">{stopped.line}</p>}
            <QuestionDots answers={answers} working={working} onPick={setOpen} />
          </>
        }
      >
        <AnswerLines rows={rows.slice(at, at + PAGE)} onPick={setOpen} />
        <div className="px-4 py-2">
          <Pager offset={at} limit={PAGE} total={rows.length} onChange={setOffset} />
        </div>
      </PanelSplit>
      {open && <QuestionWindow item={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function AnswerLines({ rows, onPick }: { rows: AskedQuestion[]; onPick: (question: AskedQuestion) => void }) {
  if (rows.length === 0) return <p className="px-6 py-5 text-[13px] text-ink-muted">{t('The first answer comes soon.')}</p>;
  return (
    <Table aria-label={t('Answers')}>
      <thead>
        <tr>
          <Th>{t('Question')}</Th>
          <Th>{t('Answer')}</Th>
          <Th>{t('Expected')}</Th>
          <Th>{t('Result')}</Th>
          <Th>{t('Time')}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="cursor-pointer transition-colors hover:bg-raised/40" onClick={() => onPick(row)}>
            <Td className="max-w-0 w-2/5">
              <button type="button" className="block w-full truncate text-left text-ink" title={row.question}>
                {row.question}
              </button>
            </Td>
            <Td className="max-w-0 w-1/5">
              <span className={cn('block truncate', row.error && 'text-fail')}>{row.error ?? row.answer}</span>
            </Td>
            <Td className="max-w-0 w-1/5">
              <span className="block truncate">{row.expected ?? '–'}</span>
            </Td>
            <Td className="whitespace-nowrap">
              <RightMark right={row.right} />
            </Td>
            <Td className="font-mono text-xs whitespace-nowrap">{row.seconds === null ? '–' : formatSeconds(row.seconds)}</Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function RightMark({ right }: { right?: boolean }) {
  if (right === undefined) return <>–</>;
  return (
    <span className="inline-flex items-center gap-1.5">
      {right ? <Check aria-hidden className="size-3.5 text-done" /> : <X aria-hidden className="size-3.5 text-fail-bar" />} {right ? t('Right') : t('Wrong')}
    </span>
  );
}

/** One question of the run with what every step gave. */
export function QuestionWindow({ item, onClose }: { item: AskedQuestion; onClose: () => void }) {
  const text = (value: string) => <span className="whitespace-pre-wrap">{value}</span>;
  const facts: Fact[] = [
    { name: t('Answer'), value: text(item.error ?? item.answer), end: item.right !== undefined && <RightMark right={item.right} /> },
    ...(item.expected ? [{ name: t('Expected'), value: text(item.expected) }] : []),
    ...(item.steps.length > 1 ? item.steps.map((step) => ({ name: step.name, value: text(step.error ?? step.output ?? ''), end: formatSeconds(step.latency_s) })) : []),
    ...(item.seconds === null ? [] : [{ name: t('Time'), value: formatSeconds(item.seconds) }]),
  ];
  return (
    <Modal size="md" title={t('One question')} note={item.id} onClose={onClose}>
      <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto">
        <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-strong">{item.question}</p>
        <Facts facts={facts} />
      </div>
    </Modal>
  );
}
