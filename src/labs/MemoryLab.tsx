import { useMutation } from '@tanstack/react-query';
import { Cpu, ListChecks, RotateCw, Send, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, Card, CardHeader, EmptyState, ErrorState, IntervalLine, LongWait, Menu, Modal, StateChip, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { formatPercent } from '../lib/format';
import { cn } from '../lib/utils';
import { useWriteProject } from '../projects/ProjectContext';
import { CostNote } from '../spend/CostNote';
import { SpendButton } from '../spend/SpendButton';
import { GoldenSetCard } from './GoldenSetCard';
import { LABS } from './labApi';
import { LabShell, LabSides, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import type { ChatReply, ConsistencyReport } from './types';

const lab = LABS.memory;

export const MEMORY_LAB: LabInfo = {
  title: t('Memory lab'),
  description: t('What does an agent remember in a long chat?'),
  node: 'memory_chat',
  standalone: 'memory',
  api: lab,
};
/** Fewer questions than this give a wide interval. */
const ENOUGH = 30;

interface Turn {
  message: string;
  reply: ChatReply;
  rating?: 1 | -1;
}

/** A name that nobody guesses and no other conversation has. */
function newSession(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `sess_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

export function MemoryLab() {
  const [model, setModel] = useState('');
  const [session, setSession] = useState(newSession);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [message, setMessage] = useState('');
  const [choosing, setChoosing] = useState(false);
  const project = useWriteProject();

  const chat = useMutation({
    mutationFn: (text: string) => lab.post<ChatReply>('/chat', { message: text, session_id: session, model: model || null }),
    onSuccess: (reply, text) => {
      setTurns((current) => [...current, { message: text, reply }]);
      setMessage('');
    },
  });
  const feedback = useMutation({
    mutationFn: ({ index, rating }: { index: number; rating: 1 | -1 }) => lab.post('/feedback', { session_id: session, user_message: turns[index].message, ai_response: turns[index].reply.response, rating }),
    onSuccess: (_, { index, rating }) => setTurns((current) => current.map((turn, at) => (at === index ? { ...turn, rating } : turn))),
  });
  const consistency = useMutation({ mutationFn: () => lab.post<ConsistencyReport>('/consistency', { model: model || null }) });

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (message.trim()) chat.mutate(message.trim());
  };
  const restart = () => {
    setSession(newSession());
    setTurns([]);
    chat.reset();
  };
  const kept = turns.flatMap((turn, index) => (turn.reply.saved_fact ? [{ turn: index + 1, fact: turn.reply.saved_fact }] : []));
  const wrong = turns
    .map((turn, index) => ({ turn, index }))
    .filter(({ turn }) => turn.rating === -1)
    .map(({ turn, index }) => ({ id: `${session}-${index + 1}`, question: turn.message, response: turn.reply.response, label: '', session_id: session }));

  return (
    <LabShell
      info={MEMORY_LAB}
      actions={
        <SpendButton
          project={project?.slug ?? ''}
          work={() => ({ lab: { lab: 'memory', path: '/consistency', body: { model: model || null } } })}
          title={t('Run the scripted chats')}
          variant="primary"
          onSpend={() => consistency.mutate()}
          busy={consistency.isPending}
        >
          <ListChecks aria-hidden className="size-4" /> {t('Run the scripted chats')}
        </SpendButton>
      }
    >
      <LabSides
        wide="left"
        left={
          <Card>
            <CardHeader
              title={t('Chat')}
              note={model || t('default model of the lab')}
              actions={
                <span className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={restart}>
                    <RotateCw aria-hidden className="size-3.5" /> {t('New session')}
                  </Button>
                  <Menu label={t('More')} items={[{ label: t('Change the model'), Icon: Cpu, onSelect: () => setChoosing(true) }]} />
                </span>
              }
            />
            <div className="flex flex-col gap-3 px-[18px] pb-[18px]">
              {turns.length === 0 && !chat.isPending && <EmptyState title={t('Tell a fact, talk about something else, then ask for it.')} />}
              {turns.map((turn, index) => (
                <TurnLines key={index} turn={turn} onRate={(rating) => feedback.mutate({ index, rating })} />
              ))}
              {chat.isPending && <LongWait />}
              {chat.error && <ErrorState error={chat.error} />}
              {feedback.error && <ErrorState error={feedback.error} />}
              <form onSubmit={send} className="flex gap-2">
                <input
                  aria-label={t('Message')}
                  value={message}
                  placeholder={t('Write a message')}
                  onChange={(event) => setMessage(event.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-line-strong bg-well px-3 text-sm"
                />
                <Button type="submit" busy={chat.isPending} disabled={!message.trim()}>
                  <Send aria-hidden className="size-4" /> {t('Send')}
                </Button>
              </form>
              <CostNote project={project?.slug ?? ''} work={message.trim() ? { lab: { lab: 'memory', path: '/chat', body: { message, model: model || null } } } : null} />
            </div>
          </Card>
        }
        right={
          <>
            <Card className="overflow-hidden">
              <CardHeader title={t('Kept for later')} />
              {kept.length === 0 ? (
                <p className="px-[18px] pb-4 text-[13px] text-ink-muted">{t('Nothing yet. A new session forgets the chat and keeps these facts.')}</p>
              ) : (
                <ul className="text-[13px]">
                  {kept.map(({ turn, fact }) => (
                    <li key={turn} className="eb-enter flex min-h-11 items-center gap-3 border-t border-line px-[18px] py-2.5">
                      <span className="min-w-0 flex-1 break-words text-ink">{fact}</span>
                      <span className="text-xs text-ink-muted">{t('turn {0}', turn)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {consistency.error && <ErrorState error={consistency.error} />}
            {consistency.isPending && (
              <Card>
                <LongWait />
              </Card>
            )}
            {consistency.data && <Scripted report={consistency.data} />}
            {wrong.length > 0 && <GoldenSetCard rows={wrong} note={`memory chat ${session}: turns marked wrong`} what={t('turns')} />}
          </>
        }
      />
      {choosing && (
        <Modal size="md" title={t('Model of the chat')} onClose={() => setChoosing(false)}>
          <div className="flex flex-col gap-5">
            <ModelSelect value={model} onChange={setModel} />
            <WindowFoot left={<span />}>
              <Button variant="primary" onClick={() => setChoosing(false)}>
                {t('Done')}
              </Button>
            </WindowFoot>
          </div>
        </Modal>
      )}
    </LabShell>
  );
}

/** What the user said and what the agent said; the user can judge the answer. */
function TurnLines({ turn, onRate }: { turn: Turn; onRate: (rating: 1 | -1) => void }) {
  return (
    <>
      <p className="eb-enter ml-auto w-fit max-w-[80%] rounded-xl bg-chip px-3.5 py-2.5 text-sm break-words text-chip-ink">{turn.message}</p>
      <div className="eb-enter flex max-w-[80%] flex-wrap items-center gap-2">
        <p className="w-fit rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm break-words whitespace-pre-wrap text-ink">{turn.reply.response}</p>
        {turn.reply.recalled_facts.length > 0 && <StateChip tone="good">{t('REMEMBERED')}</StateChip>}
        <span className="flex">
          <Button size="sm" variant="ghost" aria-label={t('The answer is right')} aria-pressed={turn.rating === 1} className={cn(turn.rating === 1 && 'text-pass')} onClick={() => onRate(1)}>
            <ThumbsUp aria-hidden className="size-3.5" />
          </Button>
          <Button size="sm" variant="ghost" aria-label={t('The answer is wrong')} aria-pressed={turn.rating === -1} className={cn(turn.rating === -1 && 'text-fail')} onClick={() => onRate(-1)}>
            <ThumbsDown aria-hidden className="size-3.5" />
          </Button>
        </span>
      </div>
    </>
  );
}

function Scripted({ report }: { report: ConsistencyReport }) {
  const [open, setOpen] = useState(false);
  const { consistency_rate: rate, consistency_rate_ci_lower: lower, consistency_rate_ci_upper: upper, total_recall_turns: asked } = report;
  const forgotten = report.turn_results.filter((turn) => turn.consistent === false);
  return (
    <Card className="eb-enter">
      <CardHeader
        title={t('Scripted chats')}
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            {t('Questions')}
          </Button>
        }
      />
      <div className="flex flex-col gap-2 px-[18px] pb-[18px]">
        <p className="flex items-baseline gap-2.5">
          <span className="text-[26px] font-semibold text-strong">{t('{0} of {1}', report.consistent_count, asked)}</span>
          <span className="text-[13px] text-ink-muted">{t('remembered')}</span>
        </p>
        <IntervalLine lower={lower} upper={upper} point={rate} min={0} tone={forgotten.length ? 'nd' : 'pass'} label={t('interval {0} to {1}', lower.toFixed(2), upper.toFixed(2))} />
        <p className="text-[13px] text-ink-muted">{asked < ENOUGH ? t('{0} questions are few. The real rate can be {1}.', asked, formatPercent(lower, 0)) : t('The real rate is at least {0}.', formatPercent(lower, 0))}</p>
      </div>
      {open && (
        <Modal title={t('Scripted chats')} note={t('{0} of {1} remembered', report.consistent_count, asked)} onClose={() => setOpen(false)}>
          <ul className="text-[13px]">
            {report.turn_results
              .filter((turn) => turn.consistent !== null)
              .map((turn) => (
                <li key={`${turn.scenario_name}-${turn.turn_index}`} className="flex items-start gap-3 border-t border-line py-3 first:border-t-0">
                  <StateChip tone={turn.consistent ? 'good' : 'bad'}>{turn.consistent ? t('REMEMBERED') : t('FORGOT')}</StateChip>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-ink">{turn.message}</span>
                    <span className="text-ink-muted">{turn.response}</span>
                    {!turn.consistent && turn.expected_facts && <span className="text-ink-muted">{t('right answer: {0}', turn.expected_facts.join(', '))}</span>}
                  </span>
                </li>
              ))}
          </ul>
        </Modal>
      )}
    </Card>
  );
}
