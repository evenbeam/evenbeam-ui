import type { EstimateRequest } from '../api/types';
import { t } from '../i18n';
import { useDebounced } from '../studio/useDebounced';
import { useEstimate } from './api';
import { Spend } from './Spend';

/** The tokens of one small request, next to its button. */
export function CostNote({ project, work }: { project: string; work: EstimateRequest | null }) {
  const settled = useDebounced(JSON.stringify(work), 600);
  const { data } = useEstimate(project, JSON.parse(settled) as EstimateRequest | null);
  if (!work || !data?.calls) return null;
  const short = data.tokens_left != null && data.tokens_left < data.tokens;
  return (
    <span className={short ? 'text-xs font-semibold text-fail' : 'text-xs text-ink-muted'}>
      {t('about {0} tokens', data.tokens.toLocaleString())}
      {data.cost != null && ` · ${Spend.cost(data.cost)}`}
      {short && ` · ${t('{0} left today', data.tokens_left!.toLocaleString())}`}
    </span>
  );
}
