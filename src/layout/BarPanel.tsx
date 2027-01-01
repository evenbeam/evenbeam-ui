import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/utils';

/** The look of a panel that opens under the top bar. */
export const PANEL = 'eb-pop z-50 max-w-[calc(100vw-1.5rem)] rounded-[14px] border border-line-strong bg-pop p-2 shadow-[0_24px_60px_rgba(2,6,23,.6)]';
export const PANEL_ROW = 'flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-raised';

/** A small grey title over a part of a panel. */
export function PanelTitle({ children }: { children: ReactNode }) {
  return <p className="px-2.5 pt-2 pb-1 text-xs text-ink-muted">{children}</p>;
}

export function PanelLine() {
  return <div aria-hidden className="my-2 h-px bg-line-strong" />;
}

/** The inside of a row: icon, name with a line under it, a short word on the right. */
export function PanelText({ icon: Icon, name, note, end, on = false }: { icon: LucideIcon; name: ReactNode; note?: ReactNode; end?: ReactNode; on?: boolean }) {
  return (
    <>
      <Icon aria-hidden className={cn('size-[17px] shrink-0', on ? 'text-link' : 'text-ink-muted')} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('truncate font-medium', on ? 'text-link' : 'text-strong')}>{name}</span>
        {note && <span className="truncate text-xs text-ink-muted">{note}</span>}
      </span>
      {end !== undefined && end !== '' && <span className="shrink-0 text-xs text-ink-muted">{end}</span>}
    </>
  );
}
