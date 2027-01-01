import type { Estimate } from '../api/types';
import { t } from '../i18n';
import { Spend } from './Spend';

/** Calls, tokens and money of a piece of work, next to what is left today. */
export function EstimateView({ estimate }: { estimate: Estimate }) {
  const { calls, tokens, most_tokens: most, cost, tokens_left: left } = estimate;
  const local = estimate.models.length > 0 && estimate.models.every((model) => model.provider === 'ollama');
  const asleep = estimate.models.filter((model) => model.asleep).map((model) => model.model);
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid gap-3 sm:grid-cols-3">
        <Count title={t('Model requests')} value={calls.toLocaleString()} />
        <Count title={t('Tokens')} value={t('about {0}', tokens.toLocaleString())} note={most ? t('{0} at most', most.toLocaleString()) : undefined} />
        <Count title={t('Cost')} value={cost != null ? Spend.cost(cost) : local ? t('none') : '–'} note={cost != null ? undefined : local ? t('the model runs here') : t('no price is set')} />
      </dl>
      {estimate.models.length > 1 && (
        <ul className="rounded-xl bg-well px-4 py-2 text-[13px]">
          {estimate.models.map((model) => (
            <li key={model.model} className="flex justify-between gap-3 py-1">
              <span className="min-w-0 break-words text-ink-soft">{model.model}</span>
              <span className="text-ink-muted tabular-nums">{t('{0} requests · {1} tokens', model.calls.toLocaleString(), (model.prompt_tokens + model.completion_tokens).toLocaleString())}</span>
            </li>
          ))}
        </ul>
      )}
      {asleep.length > 0 && <p className="text-sm text-ink-soft">{t('{0} is not in memory. The first answer waits until it is, then it is fast.', asleep.join(', '))}</p>}
      {left != null && (
        <p role="status" className={left < tokens ? 'text-sm font-semibold text-fail' : 'text-sm text-ink-soft'}>
          {left === 0
            ? t('You have no tokens left today. They come back at 00:00 UTC.')
            : left < tokens
              ? t('You have {0} tokens left today, so it will stop before its end.', left.toLocaleString())
              : t('{0} tokens are left today, this takes {1}% of them.', left.toLocaleString(), Math.max(1, Math.round((tokens / left) * 100)))}
        </p>
      )}
    </div>
  );
}

function Count({ title, value, note }: { title: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-well p-4">
      <dt className="text-xs text-ink-muted">{title}</dt>
      <dd className="text-lg font-semibold text-strong tabular-nums">{value}</dd>
      {note && <span className="text-xs text-ink-muted">{note}</span>}
    </div>
  );
}
