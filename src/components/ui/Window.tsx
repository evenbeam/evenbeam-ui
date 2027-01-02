import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../../i18n';
import { cn } from '../../lib/utils';
import { Button } from './Button';

/** The buttons at the end of a window: Cancel or something else on the left, the work on the right. */
export function WindowFoot({ onCancel, left, children }: { onCancel?: () => void; left?: ReactNode; children?: ReactNode }) {
  return (
    <div className="-mx-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-line px-5 pt-4">
      {left ?? (
        <Button variant="ghost" onClick={onCancel}>
          {t('Cancel')}
        </Button>
      )}
      <span className="flex flex-wrap gap-2.5">{children}</span>
    </div>
  );
}

/** One thing to know before the button, in a quiet box. */
export function InfoBox({ Icon, tone = 'plain', children }: { Icon: LucideIcon; tone?: 'plain' | 'warn'; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 rounded-[10px] border border-line bg-canvas px-3.5 py-3 text-[13px] text-ink-soft">
      <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', tone === 'warn' ? 'text-link' : 'text-ink-muted')} />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

export interface Fact {
  name: string;
  value: ReactNode;
  /** At the end of the line: if it is enough, what is left. */
  end?: ReactNode;
}

/** Names and values as lines in one box. */
export function Facts({ facts, plain = false }: { facts: Fact[]; plain?: boolean }) {
  return (
    <dl className={cn('text-[13px]', !plain && 'overflow-hidden rounded-[10px] border border-line bg-canvas')}>
      {facts.map(({ name, value, end }) => (
        <div key={name} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-4 py-2.5 first:border-t-0">
          <dt className="w-28 shrink-0 text-ink-muted">{name}</dt>
          <dd className="min-w-0 flex-1 break-words text-ink">{value}</dd>
          {end && <dd className="text-ink-muted">{end}</dd>}
        </div>
      ))}
    </dl>
  );
}
