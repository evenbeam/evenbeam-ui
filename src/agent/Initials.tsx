import { cn } from '../lib/utils';

/** Two letters of the name in a square: the picture of an agent. */
export function Initials({ name, large = false }: { name: string; large?: boolean }) {
  const parts = name.split(/[-_]+/).filter(Boolean);
  const letters = (parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase();
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center border border-line bg-well font-bold text-strong', large ? 'size-11 rounded-xl text-sm' : 'size-9 rounded-[10px] text-xs')}>
      {letters}
    </span>
  );
}
