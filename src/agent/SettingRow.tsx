import type { ReactNode } from 'react';

/** One setting: its name, what it is now, and the button that changes it. */
export function SettingRow({ name, value, children }: { name: string; value: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex min-h-[66px] flex-wrap items-center gap-3 border-t border-line px-[18px] py-3 text-[13px]">
      <span className="flex min-w-40 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold text-strong">{name}</span>
        <span className="break-words text-ink-muted">{value}</span>
      </span>
      {children}
    </li>
  );
}
