import { Moon } from 'lucide-react';
import { useState } from 'react';
import { useOperation, useSaveOperation } from '../api/platform';
import type { OperationSettings } from '../api/types';
import { Button, Modal, SelectField, Spinner, useToast } from '../components/ui';
import { t } from '../i18n';
import { HOURS, localHour } from './hours';

const OFF = 'off';
const PROOF = [26, 50, 74].map((value) => ({ value, label: t('{0} h', value) }));
const AGE = [1, 3, 7, 14, 30].map((value) => ({ value, label: value === 1 ? t('1 day') : t('{0} days', value) }));

/** When the nightly check runs and how long a proof is good (canvas: Nightly checks, Settings). */
export function CheckSettings({ live, onClose }: { live: number; onClose: () => void }) {
  const settings = useOperation().data;
  return (
    <Modal title={t('Nightly checks')} onClose={onClose}>
      {settings ? <SettingsForm settings={settings} live={live} onClose={onClose} /> : <Spinner />}
    </Modal>
  );
}

function SettingsForm({ settings, live, onClose }: { settings: OperationSettings; live: number; onClose: () => void }) {
  const save = useSaveOperation();
  const toast = useToast();
  const [start, setStart] = useState(settings.nightly_on ? String(settings.nightly_hour_utc) : OFF);
  const [proof, setProof] = useState(settings.proof_hours);
  const [age, setAge] = useState(settings.max_age_days);
  const on = start !== OFF;
  const submit = () =>
    save.mutate(
      { nightly_on: on, ...(on && { nightly_hour_utc: Number(start) }), proof_hours: proof, max_age_days: age },
      {
        onSuccess: () => {
          toast(t('Saved, in use now.'), 'success');
          onClose();
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label={t('Start at')} hint={on ? t('Your local time.') : t('No check starts by itself.')} value={start} onChange={(event) => setStart(event.target.value)}>
          <option value={OFF}>{t('Off: no nightly check')}</option>
          {HOURS.map((hour) => (
            <option key={hour.utc} value={hour.utc}>
              {hour.label}
            </option>
          ))}
        </SelectField>
        <NumberChoice label={t('A proof is good for')} hint={t('After this time the version is NOT CHECKED.')} value={proof} options={PROOF} onChange={setProof} />
      </div>
      <NumberChoice label={t('Cloud models run again after')} hint={t('Their owner can change them without telling you.')} value={age} options={AGE} onChange={setAge} />
      <p className="flex items-start gap-2.5 rounded-[10px] border border-line bg-canvas px-3.5 py-3 text-[13px] text-ink-soft">
        <Moon aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-muted" />
        {on ? t('Next check at {0}: {1} live versions. Only those with a change run a gate.', localHour(Number(start)), live) : t('A live version shows NOT CHECKED when its last gate is {0} days old.', age)}
      </p>
      <div className="-mx-5 flex justify-end gap-2.5 border-t border-line px-5 pt-4">
        <Button variant="ghost" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant="primary" busy={save.isPending} onClick={submit}>
          {t('Save')}
        </Button>
      </div>
    </div>
  );
}

/** A list of numbers. A number that someone else saved stays a choice. */
function NumberChoice({ label, hint, value, options, onChange }: { label: string; hint: string; value: number; options: { value: number; label: string }[]; onChange: (value: number) => void }) {
  const known = options.some((option) => option.value === value);
  return (
    <SelectField label={label} hint={hint} value={value} onChange={(event) => onChange(Number(event.target.value))}>
      {!known && <option value={value}>{value}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </SelectField>
  );
}
