import { useModels } from '../api/queries';
import { ModelOptions, ModelPlace } from '../agent/ModelPlace';
import { SelectField, TextField } from '../components/ui';
import { t } from '../i18n';

/**
 * The model of a lab call, from the gateway's model list. Without the
 * gateway the user types a name; an empty value uses the lab's default.
 */
export function ModelSelect({ value, onChange, label = t('Model'), empty = t('default model of the lab') }: { value: string; onChange: (model: string) => void; label?: string; /** What no choice means. */ empty?: string }) {
  const models = useModels();
  const names = models.data?.models ?? [];
  if (!names.length) {
    return (
      <TextField
        label={label}
        value={value}
        placeholder={empty}
        hint={models.isPending ? t('Loading the models of the gateway…') : t('The gateway does not list models. Type a name.')}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  return (
    <SelectField label={label} value={value} onChange={(event) => onChange(event.target.value)} hint={<ModelPlace place={models.data?.details?.find((item) => item.name === value)} className="mt-0.5" />}>
      <option value="">{empty}</option>
      <ModelOptions names={names} details={models.data?.details} />
    </SelectField>
  );
}
