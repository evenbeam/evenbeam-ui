import { SelectField } from '../components/ui';
import { t } from '../i18n';

const LOW_ENDS = [0.6, 0.7, 0.8, 0.9];

/** The share of good answers that the gate asks for. */
export function LowEnd({ value, disabled, onChange }: { value: number; disabled?: boolean; onChange: (value: number) => void }) {
  return (
    <SelectField label={t('At least this share must be good (low end)')} value={value} disabled={disabled} onChange={(event) => onChange(Number(event.target.value))}>
      {[...new Set([...LOW_ENDS, value])].sort().map((low) => (
        <option key={low} value={low}>
          {low.toFixed(2)}
        </option>
      ))}
    </SelectField>
  );
}
