import type { ReactNode } from 'react';

/** One setting as a line: what it is on the left, the choice on the right. */
export function SettingLine({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line px-[18px] py-3">
      <span className="min-w-52 flex-1">
        <span className="block text-sm font-semibold text-strong">{label}</span>
        {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
      </span>
      <span className="w-full sm:w-60">{children}</span>
    </div>
  );
}
