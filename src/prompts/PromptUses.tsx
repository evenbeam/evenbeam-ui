import type { PromptUse } from '../api/types';
import { StageBadge } from '../components/ui';
import { t } from '../i18n';

/** The agent versions of a prompt in one line: the live one or the newest, and how many more. */
export function PromptUses({ uses }: { uses: PromptUse[] }) {
  if (uses.length === 0) return <>–</>;
  const first = uses.find((use) => use.stage === 'production') ?? uses.find((use) => use.stage === 'candidate') ?? uses[0];
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="font-mono text-xs">{first.ref.split('/').at(-1)}</span>
      {(first.stage === 'production' || first.stage === 'candidate') && <StageBadge stage={first.stage} />}
      {uses.length > 1 && <span>{t('+{0} more', uses.length - 1)}</span>}
    </span>
  );
}
