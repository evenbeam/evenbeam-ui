import { t } from '../i18n';

const text = (value: unknown) => (value === undefined || value === null ? '' : String(value));

/** The setting that tells two nodes of one type apart. */
export function nodeValue(type: string, config: Record<string, unknown>): string {
  const named = () => (config.name ? `${text(config.name)}${config.version ? `@${text(config.version)}` : ''}` : '');
  switch (type) {
    case 'dataset_loader':
      return named() || text(config.path).split('/').pop() || t('choose a dataset');
    case 'model_ref':
      return text(config.alias ?? config.model) || t('choose a model');
    case 'prompt_template':
      return named() || text(config.template) || t('choose a prompt');
    case 'agent_flow':
      return ((config.flow as { steps?: { name: string }[] } | undefined)?.steps ?? []).map((step) => step.name).join(' → ');
    case 'generate':
      return Number(config.reruns ?? 1) > 1 ? t('asks {0} times', text(config.reruns)) : t('asks once');
    case 'gate': {
      const rates = Object.entries((config.rates as Record<string, number> | undefined) ?? {});
      const limits = [...rates.map(([, limit]) => `${Math.round(limit * 100)}%`), ...(config.p95_max_s ? [`${text(config.p95_max_s)} s`] : [])];
      return limits.length ? limits.join(', ') : t('no limit yet');
    }
    case 'match_scorer': {
      const scorer = config.scorer as { name?: string; labels?: string[]; field?: string } | undefined;
      if (scorer?.name === 'label_set') return t('words: {0}', (scorer.labels ?? []).join(', '));
      if (scorer?.name === 'json_field') return t('field {0}', text(scorer.field));
      return scorer?.name === 'exact' ? t('the same text') : scorer?.name === 'regex' ? t('a pattern') : t('the right words');
    }
    default:
      return text(config.model ?? config.name);
  }
}
