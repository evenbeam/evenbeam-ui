import { cn } from '../lib/utils';

export function Avatar({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full border border-line bg-raised font-bold text-strong', small ? 'size-7 text-[10px]' : 'size-8 text-[11px]')}>
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}
