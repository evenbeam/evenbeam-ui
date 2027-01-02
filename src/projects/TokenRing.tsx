import { Clock, Cloud, Laptop } from 'lucide-react';
import { Link } from 'react-router';
import { useModels, useProjectQuota } from '../api/queries';
import { useAccess } from '../auth/session';
import { t } from '../i18n';
import { PANEL, PANEL_ROW, PanelLine, PanelText, PanelTitle } from '../layout/BarPanel';
import { usePopover } from '../layout/usePopover';
import { cn } from '../lib/utils';
import { useOwnModelTokens } from '../spend/api';
import { Spend, type SpendTone } from '../spend/Spend';

const STROKE: Record<SpendTone, string> = { none: 'stroke-ink-muted', good: 'stroke-pass-bar', low: 'stroke-low', lower: 'stroke-lower', empty: 'stroke-fail-bar' };
const ROUND = 2 * Math.PI * 8;
const MODELS = 5;

/** The tokens that are left today, as a ring. Few tokens: the number shows too. */
export function TokenRing({ project }: { project: string | null }) {
  const { box, open, setOpen } = usePopover();
  const quota = useProjectQuota(project ?? '', true);
  if (!project || !quota.data) return null;
  const spend = new Spend(quota.data);
  const { tokens, tokenPercent: percent } = spend;
  const tone = Spend.toneOf(percent);
  const few = tone === 'lower' || tone === 'empty';
  const label = percent === null ? t('Tokens: no limit') : t('Tokens: {0}% left today', percent);
  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen(!open)} className="flex h-9 items-center gap-2 rounded-lg px-1 transition hover:brightness-125">
        <svg aria-hidden viewBox="0 0 20 20" className="size-5 -rotate-90 fill-none">
          <circle cx="10" cy="10" r="8" strokeWidth="2.5" className="stroke-line-strong" />
          {percent !== 0 && <circle cx="10" cy="10" r="8" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(ROUND * (percent ?? 100)) / 100} ${ROUND}`} className={cn('transition-[stroke-dasharray] duration-500', STROKE[tone])} />}
        </svg>
        {few && <span className={cn('hidden text-xs font-semibold whitespace-nowrap sm:inline', Spend.INK[tone])}>{tokens ? t('{0} left', tokens.left.toLocaleString()) : `${percent}%`}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label={t('Tokens today')} className={cn(PANEL, 'fixed top-14 right-3 w-[340px] sm:absolute sm:top-full sm:right-0 sm:mt-2')}>
          <div className="flex flex-col gap-2.5 p-2.5">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-strong">{tokens ? t('{0} tokens left', tokens.left.toLocaleString()) : t('{0} tokens used', spend.used.toLocaleString())}</span>
              {percent !== null && <span className="text-xs text-ink-muted">{percent}%</span>}
            </span>
            {percent !== null && (
              <span aria-hidden className="block h-1 overflow-hidden rounded bg-track">
                <span className={cn('block h-full rounded', Spend.BAR[tone])} style={{ width: `${percent}%` }} />
              </span>
            )}
            <span className="text-xs leading-relaxed text-ink-muted">
              {tokens ? t('You used {0} of {1} today. It starts again at 00:00 UTC.', tokens.used.toLocaleString(), tokens.most.toLocaleString()) : t('There is no limit in tokens today.')}
            </span>
          </div>
          <ByModel project={project} most={tokens?.left ?? null} />
          <PanelLine />
          <Where project={project} />
        </div>
      )}
    </div>
  );
}

/** What is left for each model: the limit of the model, or what is left in all. */
function ByModel({ project, most }: { project: string; most: number | null }) {
  const own = useOwnModelTokens(project).data ?? [];
  const local = new Map((useModels(project).data?.details ?? []).map((model) => [model.name, model.local]));
  if (own.length === 0) return null;
  const rows = [...own].sort((a, b) => (a.tokens_left ?? Infinity) - (b.tokens_left ?? Infinity) || b.tokens_today - a.tokens_today);
  const shown = rows.length > MODELS ? rows.slice(0, MODELS - 1) : rows;
  return (
    <>
      <PanelLine />
      <PanelTitle>{t('Left for each model')}</PanelTitle>
      <ul>
        {shown.map((row) => {
          const Icon = local.get(row.model) === false ? Cloud : Laptop;
          const limit = row.tokens_left === null || row.tokens_left === undefined ? null : row.tokens_today + row.tokens_left;
          const few = limit !== null && row.tokens_left! <= limit / 4;
          return (
            <li key={row.model} className="flex items-center gap-2.5 px-2.5 py-1.5 text-[13px]">
              <Icon aria-hidden className="size-3.5 shrink-0 text-ink-muted" />
              <span className="min-w-0 flex-1 truncate text-strong">{row.model}</span>
              <span className={cn('whitespace-nowrap', few ? 'text-lower' : 'text-ink')}>
                {limit !== null ? t('{0} of {1}', row.tokens_left!.toLocaleString(), limit.toLocaleString()) : most === null ? t('no limit') : most.toLocaleString()}
              </span>
            </li>
          );
        })}
        {rows.length > shown.length && (
          <li className="flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] text-ink-muted">
            <Laptop aria-hidden className="size-3.5 shrink-0" />
            {t('{0} other models', rows.length - shown.length)}
          </li>
        )}
      </ul>
    </>
  );
}

/** An admin reads who used what; the others read the limits of their project. */
function Where({ project }: { project: string }) {
  const admin = useAccess()?.canAdmin('platform.admin') ?? false;
  return (
    <Link to={admin ? '/tokens?by=model' : `/projects?project=${encodeURIComponent(project)}`} className={cn(PANEL_ROW, 'min-h-12')}>
      <PanelText icon={Clock} name={admin ? t('Where they went') : t('Limits of the project')} note={admin ? t('by person and by model') : t('requests and tokens for one day')} />
    </Link>
  );
}
