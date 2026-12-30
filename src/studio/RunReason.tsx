import { ChevronDown } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import type { Run } from '../api/types';
import { CheckTable, metricLabel } from '../components/release';
import { Button, Card, StateChip, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { RunStory } from './RunStory';

const FIRST = 3;

/** How a run ended and why: the checks behind the verdict and the answers that were wrong. */
export function RunReason({ run, stale, onNode, children }: { run: Run; stale: boolean; onNode: (id: string) => void; children?: ReactNode }) {
  const story = useMemo(() => new RunStory(run), [run]);
  const summary = useMemo(() => story.summary(), [story]);
  const wrong = useMemo(() => story.wrong(), [story]);
  const broken = run.nodes.find((node) => node.status === 'failed');
  const [open, setOpen] = useState(story.verdict !== 'PASS');
  if (!story.verdict && run.status !== 'failed') return null;
  return (
    <Card aria-label={t('Result of the run')} className={cn('overflow-hidden', stale && 'opacity-70')}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 text-[13px]">
        <StateChip tone={run.status === 'failed' ? 'bad' : RunStory.tone(story.verdict)}>{run.status === 'failed' ? t('RUN FAILED') : t(story.verdict!)}</StateChip>
        <span className="min-w-40 flex-1 break-words text-ink">{story.reason()}</span>
        {stale && <span className="text-run">{t('From before your last change.')}</span>}
        {broken && (
          <Button size="sm" className="min-h-9" onClick={() => onNode(broken.node_id)}>
            {t('Open {0}', broken.node_id)}
          </Button>
        )}
        {children}
        {summary && (
          <Button size="sm" variant="ghost" className="min-h-9" aria-expanded={open} onClick={() => setOpen(!open)}>
            {t('Checks')} <ChevronDown aria-hidden className={cn('size-3.5 transition-transform', open && 'rotate-180')} />
          </Button>
        )}
      </div>
      {open && summary && <CheckTable summary={summary} />}
      {open &&
        wrong.map(({ check, node, rows }) => (
          <section key={node} aria-label={t('Wrong answers of {0}', metricLabel(check))} className="border-t border-line">
            <div className="flex items-center justify-between gap-3 px-5 py-2.5">
              <h3 className="text-[13px] font-semibold text-strong">{t('{0}: {1} wrong answers', metricLabel(check), rows.length)}</h3>
              <Button size="sm" variant="ghost" onClick={() => onNode(node)}>
                {t('See all rows')}
              </Button>
            </div>
            <Table>
              <thead>
                <tr>
                  <Th>{t('Question')}</Th>
                  <Th>{t('Expected')}</Th>
                  <Th>{t('Answer')}</Th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, FIRST).map((row) => (
                  <tr key={row.id}>
                    <Td className="max-w-md align-top text-xs break-words">{row.asked || row.id}</Td>
                    <Td className="align-top font-mono text-xs break-words">{row.expected}</Td>
                    <Td className="max-w-md align-top font-mono text-xs break-words text-fail">
                      <span className="line-clamp-3" title={row.got}>
                        {row.got}
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </section>
        ))}
    </Card>
  );
}
