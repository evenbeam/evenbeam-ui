import { Ellipsis, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/utils';

export interface MenuItem {
  label: string;
  Icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
}

const WIDTH = 216;
const ROW = 36;

/** The other things to do with a row of a table, behind three dots. */
export function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    if (!at) return;
    list.current?.querySelector('button')?.focus({ preventScroll: true });
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !list.current?.contains(event.target as Node)) setAt(null);
    };
    const events = ['mousedown', 'keydown', 'resize', 'wheel'];
    events.forEach((name) => window.addEventListener(name, close, true));
    return () => events.forEach((name) => window.removeEventListener(name, close, true));
  }, [at]);
  if (items.length === 0) return null;
  const open = () => {
    const box = button.current!.getBoundingClientRect();
    const height = items.length * ROW + 14;
    // It opens over the button when there is no place under it.
    setAt({ left: Math.max(8, box.right - WIDTH), top: box.bottom + height + 8 > window.innerHeight ? Math.max(8, box.top - height - 4) : box.bottom + 4 });
  };
  const move = (event: React.KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const all = [...list.current!.querySelectorAll('button')];
    all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length].focus();
  };
  return (
    <>
      <button ref={button} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={at !== null} onClick={() => (at ? setAt(null) : open())} className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-raised hover:text-ink">
        <Ellipsis aria-hidden className="size-4" />
      </button>
      {at &&
        createPortal(
          <div ref={list} role="menu" aria-label={label} onKeyDown={move} style={{ ...at, width: WIDTH }} className="eb-pop fixed z-[80] flex flex-col rounded-xl border border-line-strong bg-pop p-1.5 shadow-[0_16px_40px_rgba(2,6,23,.45)]">
            {items.map(({ label: name, Icon, onSelect, danger }) => (
              <button
                key={name}
                type="button"
                role="menuitem"
                onClick={() => {
                  setAt(null);
                  onSelect();
                }}
                className={cn('flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] hover:bg-raised', danger ? 'text-fail' : 'text-ink')}
              >
                <Icon aria-hidden className="size-4 shrink-0 text-ink-muted" /> {name}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
