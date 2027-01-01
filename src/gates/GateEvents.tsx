import type { GateRun, Run } from '../api/types';
import { ServerText } from '../api/serverText';
import { Card, CardHeader } from '../components/ui';
import { t } from '../i18n';
import { formatDate, formatSeconds } from '../lib/format';

/** Who started the gate, which node ended with an error, and how it ended. */
export function GateEvents({ gate, run }: { gate: GateRun; run: Run | undefined }) {
  const failed = run?.nodes.filter((node) => node.status === 'failed') ?? [];
  const seconds = run?.finished_at ? (new Date(run.finished_at).getTime() - new Date(run.created_at).getTime()) / 1000 : 0;
  const events: [when: string, who: string, what: string][] = [
    [gate.created_at, gate.created_by ?? t('schedule'), t('started gate #{0} ({1})', gate.id, t(gate.trigger))],
    ...failed.map((node): [string, string, string] => [node.finished_at ?? gate.created_at, node.node_id, node.error_message ? ServerText.say(node.error_message) : t('failed')]),
  ];
  if (gate.verdict !== null && run?.finished_at) {
    const verdict = t(gate.verdict.replaceAll('_', ' '));
    events.push([run.finished_at, t('system'), seconds > 0 ? t('{0} after {1}', verdict, formatSeconds(seconds)) : verdict]);
  }
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('What happened')} />
      <ul>
        {events.reverse().map(([when, who, what], index) => (
          <li key={index} className="grid min-h-[42px] grid-cols-[150px_110px_1fr] items-center gap-3.5 border-t border-line px-[18px] py-1.5 text-[13px]">
            <span className="text-ink-muted">{formatDate(when)}</span>
            <span className="truncate font-semibold text-strong">{who}</span>
            <span className="min-w-0 break-words">{what}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
