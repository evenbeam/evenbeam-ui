import type { PromptRecord } from '../api/types';
import { t } from '../i18n';

/** Saved prompts as options: the ones that an agent uses, then the rest. The line is the start of the text. */
export function PromptOptions({ prompts }: { prompts: PromptRecord[] }) {
  const groups: [string, PromptRecord[]][] = [
    [t('Used by an agent'), prompts.filter((prompt) => prompt.uses?.length)],
    [t('Not used yet'), prompts.filter((prompt) => !prompt.uses?.length)],
  ];
  return groups.map(
    ([label, list]) =>
      list.length > 0 && (
        <optgroup key={label} label={label}>
          {list.map((prompt) => (
            <option key={prompt.id} value={prompt.id} data-line={(prompt.latest.system || prompt.latest.template).slice(0, 120)}>
              {prompt.name}
            </option>
          ))}
        </optgroup>
      ),
  );
}
