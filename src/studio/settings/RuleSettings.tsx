import { Check, Plus, X } from 'lucide-react';
import { useId, useState } from 'react';
import { useAssets } from '../../api/queries';
import { useFields } from '../../data/api';
import { TextField } from '../../components/ui';
import { t } from '../../i18n';
import { cn } from '../../lib/utils';
import { AnswerRule, type RuleConfig } from '../AnswerRule';
import type { SettingsProps } from './NodeSettings';
import { SettingsSplit } from './SettingsSplit';

const RULES: { name: RuleConfig['name']; title: string; line: string }[] = [
  { name: 'label_set', title: t('One of these words'), line: t('and none of the others') },
  { name: 'exact', title: t('The same text'), line: t('nothing more, nothing less') },
  { name: 'contains', title: t('It has the right words'), line: t('more text is fine') },
  { name: 'json_field', title: t('A field of the JSON'), line: t('for example category') },
  { name: 'regex', title: t('A pattern'), line: t('for experts, a regex') },
];

/** When an answer counts as right, with a place to try the rule. */
export function RuleSettings({ node, nodes, project, onChange }: SettingsProps) {
  const { config } = node.data;
  const group = useId();
  const rule: RuleConfig = { name: 'contains', ...(config.scorer as Partial<RuleConfig> | undefined) };
  const change = (part: Partial<RuleConfig>) => onChange({ ...config, scorer: { ...rule, ...part } });
  // The list that the dataset has for its right answers is the first offer.
  const loader = nodes.find((item) => item.data.spec.type === 'dataset_loader')?.data.config;
  const asset = useAssets('dataset', project).data?.find((item) => item.latest?.sha256 === loader?.sha256);
  const fields = useFields(asset?.id ?? 0, asset !== undefined).data;
  const offered = fields?.fields.find((field) => field.rule.name === loader?.expected_field)?.rule.values ?? [];
  const labels = rule.labels ?? [];
  const missing = offered.filter((label) => !labels.includes(label));
  return (
    <SettingsSplit title={t('Try the rule')} side={<TryRule rule={rule} first={labels[0] ?? offered[0] ?? ''} />}>
      <div className="flex flex-col gap-2">
        <span id={group} className="text-sm text-ink">
          {t('When is an answer right?')}
        </span>
        <div role="radiogroup" aria-labelledby={group} className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {RULES.map(({ name, title, line }) => (
            <label key={name} className={cn('flex cursor-pointer items-start gap-2.5 rounded-[10px] border px-3.5 py-2.5', rule.name === name ? 'border-primary-500 bg-amber-soft/40' : 'border-line-strong hover:border-ink-muted')}>
              <input type="radio" name={group} checked={rule.name === name} onChange={() => change({ name, ...(name === 'label_set' && labels.length === 0 ? { labels: offered } : {}) })} className="mt-1 size-4 accent-primary-500" />
              <span>
                <span className="block text-sm text-strong">{title}</span>
                <span className="text-xs text-ink-muted">{line}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
      {rule.name === 'label_set' && <Words words={labels} offered={missing} onChange={(next) => change({ labels: next })} />}
      {rule.name === 'json_field' && <TextField label={t('The field')} value={rule.field ?? ''} className="font-mono sm:max-w-72" onChange={(event) => change({ field: event.target.value })} />}
      {rule.name === 'regex' && <TextField label={t('The pattern')} hint={t('Empty: the right answer of each row is the pattern.')} value={rule.pattern ?? ''} className="font-mono" onChange={(event) => change({ pattern: event.target.value })} />}
    </SettingsSplit>
  );
}

function Words({ words, offered, onChange }: { words: string[]; offered: string[]; onChange: (words: string[]) => void }) {
  const [text, setText] = useState('');
  const add = (word: string) => {
    const clean = word.trim();
    if (clean && !words.includes(clean)) onChange([...words, clean]);
    setText('');
  };
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-ink">{t('The words')}</span>
      <span className="flex flex-wrap items-center gap-2">
        {words.map((word) => (
          <span key={word} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-canvas px-2.5 text-[13px] text-ink">
            {word}
            <button type="button" aria-label={t('Without {0}', word)} onClick={() => onChange(words.filter((item) => item !== word))} className="text-ink-muted hover:text-fail">
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
        ))}
        {offered.map((word) => (
          <button key={word} type="button" onClick={() => add(word)} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-dashed border-line-strong px-2.5 text-[13px] text-link hover:border-primary-500">
            <Plus aria-hidden className="size-3.5" /> {word}
          </button>
        ))}
        <input
          aria-label={t('Add a word')}
          placeholder={t('Add a word')}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => add(text)}
          onKeyDown={(event) => event.key === 'Enter' && add(text)}
          className="h-8 w-32 rounded-lg border border-line-strong bg-canvas px-2.5 text-[13px] text-ink focus:border-primary-400 focus:outline-none"
        />
      </span>
    </div>
  );
}

function TryRule({ rule, first }: { rule: RuleConfig; first: string }) {
  const [answer, setAnswer] = useState<string | null>(null);
  const [expected, setExpected] = useState<string | null>(null);
  const wanted = expected ?? first;
  const says = answer ?? (wanted ? t('The answer is {0}.', wanted) : '');
  const why = new AnswerRule(rule).why(says, wanted);
  return (
    <>
      <TextField label={t('The model says')} value={says} onChange={(event) => setAnswer(event.target.value)} />
      <TextField label={t('The right answer')} value={wanted} onChange={(event) => setExpected(event.target.value)} />
      <p role="status" className="flex items-center gap-2 rounded-[10px] border border-line px-4 py-2.5 text-sm text-ink">
        {why === null ? <Check aria-hidden className="size-4 text-done" /> : <X aria-hidden className="size-4 text-fail-bar" />} {why === null ? t('Right') : t('Wrong, {0}', why)}
      </p>
    </>
  );
}
