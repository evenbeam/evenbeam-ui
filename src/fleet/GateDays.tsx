import { Link } from 'react-router';
import { useRecentGates } from '../api/queries';
import type { GateRun } from '../api/types';
import { Card } from '../components/ui';
import { I18n, t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';

const DAYS = 10;
const LINES = 6;
const MOST = 200;
const DAY = 86_400_000;
const LOOKS: Record<string, { mark: string; dot: string }> = {
  PASS: { mark: 'border-pass-bar bg-pass-bg text-pass', dot: 'bg-pass-bar' },
  FAIL: { mark: 'border-fail-bar bg-fail-bg text-fail', dot: 'bg-fail-bar' },
  OTHER: { mark: 'border-ink-muted bg-nd-bg text-nd', dot: 'bg-ink-muted' },
};

/** The last ten days: where each day starts, and where a moment is on the line. */
class DayAxis {
  readonly start: number;
  private readonly end: number;

  constructor(now = new Date()) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    this.start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - DAYS + 1).getTime();
    this.end = today.getTime() + DAY;
  }

  at(moment: number): string {
    return `${((moment - this.start) / (this.end - this.start)) * 100}%`;
  }

  get days(): { at: string; text: string }[] {
    const first = new Date(this.start);
    return Array.from({ length: DAYS }, (_, index) => {
      const day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + index);
      const named = index === 0 || day.getDate() === 1;
      return { at: this.at(day.getTime()), text: new Intl.DateTimeFormat(I18n.language, named ? { day: 'numeric', month: 'short' } : { day: 'numeric' }).format(day) };
    });
  }
}

/** Every gate of the last ten days on one line for each agent (canvas: Fleet). */
export function GateDays({ showProject }: { showProject: boolean }) {
  const gates = useRecentGates(MOST).data ?? [];
  const axis = new DayAxis();
  const recent = gates.filter((gate) => new Date(gate.created_at).getTime() >= axis.start);
  const lines = new Map<string, GateRun[]>();
  for (const gate of recent) {
    const agent = gate.version.split('@')[0];
    lines.set(agent, [gate, ...(lines.get(agent) ?? [])]);
  }
  return (
    <Card className="flex flex-col px-[18px] py-[15px]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="text-sm font-semibold text-strong">{t('Gates of the last ten days')}</h2>
        <span className="flex gap-4 text-xs text-ink-muted">
          <Legend look="PASS" text="PASS" />
          <Legend look="FAIL" text="FAIL" />
          <Legend look="OTHER" text={t('no clear answer')} />
        </span>
      </div>
      {lines.size === 0 ? (
        <p className="py-8 text-center text-[13px] text-ink-muted">{t('No gate ran in the last ten days.')}</p>
      ) : (
        <div className="mt-5 grid grid-cols-[minmax(80px,max-content)_minmax(0,1fr)] gap-x-5 text-xs">
          <ul className="flex flex-col">
            {[...lines.keys()].slice(0, LINES).map((agent) => (
              <li key={agent} className="flex h-[34px] max-w-32 items-center">
                <Link to={`/agents/${agent}`} className="truncate text-ink-soft hover:text-link" title={agent}>
                  {showProject ? agent : agent.split('/')[1]}
                </Link>
              </li>
            ))}
          </ul>
          <div className="relative">
            {axis.days.map((day) => (
              <span key={day.at} aria-hidden className="absolute -top-1 bottom-6 w-px bg-line" style={{ left: day.at }} />
            ))}
            {[...lines.values()].slice(0, LINES).map((runs) => (
              <div key={runs[0].id} className="relative h-[34px] before:absolute before:inset-x-0 before:top-1/2 before:border-t before:border-dashed before:border-line-strong/70">
                {runs.map((gate) => (
                  <Mark key={gate.id} gate={gate} at={axis.at(new Date(gate.created_at).getTime())} />
                ))}
              </div>
            ))}
            <div aria-hidden className="relative mt-2 h-5 text-[11px] text-ink-muted">
              {axis.days.map((day, index) => (
                <span key={day.at} className={cn('absolute whitespace-nowrap', index > 0 && '-translate-x-1/2')} style={{ left: day.at }}>
                  {day.text}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
      {lines.size > LINES && (
        <Link to="/gates" className="mt-1 text-xs text-link hover:underline">
          {t('{0} more agents', lines.size - LINES)}
        </Link>
      )}
    </Card>
  );
}

function Legend({ look, text }: { look: string; text: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn('size-2 rounded-full', LOOKS[look].dot)} /> {text}
    </span>
  );
}

function Mark({ gate, at }: { gate: GateRun; at: string }) {
  const version = gate.version.split('@')[1];
  const verdict = gate.verdict ? t(gate.verdict.replaceAll('_', ' ')) : t('RUNNING');
  const label = t('Gate #{0}, {1}: {2}, {3}', gate.id, version, verdict, formatAgo(gate.created_at));
  return (
    <Link
      to={`/gates/${gate.id}`}
      aria-label={label}
      title={label}
      style={{ left: at }}
      className={cn('absolute top-1/2 grid h-[22px] min-w-[22px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[1.5px] px-0.5 text-[10px] font-bold transition-transform hover:z-10 hover:scale-125 focus-visible:z-10', (LOOKS[gate.verdict ?? ''] ?? LOOKS.OTHER).mark, !gate.verdict && 'border-primary-500 bg-run-bg text-run')}
    >
      {version}
    </Link>
  );
}
