import { Link } from 'react-router';
import type { PromptUse } from '../api/types';
import { StageBadge, VerdictBadge } from '../components/ui';
import { t } from '../i18n';

/** The agent versions of a prompt in one line: the live one or the newest, and how many more. */
export function PromptUses({ uses }: { uses: PromptUse[] }) {
  if (uses.length === 0) return <>–</>;
  const first = uses.find((use) => use.stage === 'production') ?? uses[0];
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span>{first.ref}</span>
      {first.stage === 'production' && <StageBadge stage={first.stage} />}
      {first.verdict && <VerdictBadge verdict={first.verdict} />}
      {uses.length > 1 && <span>{t('+{0} more', uses.length - 1)}</span>}
    </span>
  );
}

/** One agent version that has the prompt, with its stage and last gate. */
export function PromptUseLink({ use }: { use: PromptUse }) {
  const [project, rest] = use.ref.split('/');
  const [agent, number] = rest.split('@v');
  return (
    <Link to={`/agents/${project}/${agent}?v=${number}`} className="flex items-center gap-2 rounded-[10px] bg-well px-3 py-2 font-mono text-[13px] text-ink transition-colors hover:text-link">
      {use.ref}
      {(use.stage === 'production' || use.stage === 'candidate') && <StageBadge stage={use.stage} />}
      {use.verdict && <VerdictBadge verdict={use.verdict} />}
    </Link>
  );
}
