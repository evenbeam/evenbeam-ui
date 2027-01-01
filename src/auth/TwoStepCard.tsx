import { useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { useState, type FormEvent } from 'react';
import { useStartTwoStep, useTurnTwoStepOff, useTurnTwoStepOn } from '../api/accounts';
import type { Me } from '../api/types';
import { Button, ErrorState, Modal, Mono, StateChip, TextField, useToast } from '../components/ui';
import { t } from '../i18n';
import { SettingLine } from '../operate/SettingLine';
import { ME_KEY } from './session';

/** The own two-step sign-in: the password, then a code of the phone. */
export function TwoStepLine({ me }: { me: Me }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
    void queryClient.invalidateQueries({ queryKey: ME_KEY });
  };
  return (
    <>
      <SettingLine label={t('Two-step sign-in')} hint={me.two_step ? t('After the password you type a code from your phone.') : t('A stolen password alone then does not open your account.')}>
        <span className="flex items-center gap-3">
          <Button size="sm" variant={me.two_step ? 'secondary' : 'primary'} onClick={() => setOpen(true)}>
            {me.two_step ? t('Turn off') : t('Turn on')}
          </Button>
          <StateChip tone={me.two_step ? 'good' : 'none'}>{me.two_step ? t('ON') : t('OFF')}</StateChip>
        </span>
      </SettingLine>
      {open && (me.two_step ? <TurnOff onDone={close} /> : <TurnOn onDone={close} />)}
    </>
  );
}

/** Three steps, one at a time: scan, type the first code, keep the spare codes. */
function TurnOn({ onDone }: { onDone: () => void }) {
  const start = useStartTwoStep();
  const turnOn = useTurnTwoStepOn();
  const [code, setCode] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    turnOn.mutate(code.replace(/\s/g, ''));
  };
  if (turnOn.data) return <SpareCodes codes={turnOn.data.codes} onDone={onDone} />;
  return (
    <Modal title={t('Turn on the two-step sign-in')} onClose={onDone}>
      {!start.data ? (
        <div className="flex flex-col gap-4 text-sm text-ink-soft">
          <p>{t('You need an authenticator app on your phone, for example Aegis, Google Authenticator or 1Password.')}</p>
          {start.error && <ErrorState error={start.error} />}
          <div className="flex justify-end gap-2">
            <Button onClick={onDone}>{t('Cancel')}</Button>
            <Button variant="primary" busy={start.isPending} onClick={() => start.mutate()}>
              {t('I have the app')}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4 text-sm text-ink-soft">
          <p>{t('Scan this picture with the app. Then type the code that the app shows.')}</p>
          <div className="grid place-items-center">
            {/* Always dark on white: a phone cannot read the other way round. */}
            <div className="rounded-xl bg-white p-3">
              <QRCodeSVG value={start.data.address} size={184} title={t('Picture for the authenticator app')} />
            </div>
          </div>
          <details>
            <summary className="cursor-pointer text-link">{t('I cannot scan it')}</summary>
            <p className="mt-2">{t('Type this key into the app:')}</p>
            <Mono className="break-all">{start.data.secret}</Mono>
          </details>
          <CodeField value={code} onChange={setCode} error={turnOn.error?.message} />
          <div className="flex justify-end gap-2">
            <Button onClick={onDone}>{t('Cancel')}</Button>
            <Button type="submit" variant="primary" busy={turnOn.isPending}>
              {t('Turn on')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function SpareCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const toast = useToast();
  const copy = async () => {
    await navigator.clipboard.writeText(codes.join('\n'));
    toast(t('Codes copied.'), 'success');
  };
  return (
    <Modal title={t('Keep these codes')} onClose={onDone}>
      <div className="flex flex-col gap-4 text-sm text-ink-soft">
        <p>{t('Without your phone, one of these codes opens your account. Each works one time. You see them only now.')}</p>
        <ul aria-label={t('Spare codes')} className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-well p-4 text-center">
          {codes.map((code) => (
            <li key={code}>
              <Mono>{code}</Mono>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button onClick={() => void copy()}>{t('Copy')}</Button>
          <Button variant="primary" onClick={onDone}>
            {t('I saved them')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function TurnOff({ onDone }: { onDone: () => void }) {
  const turnOff = useTurnTwoStepOff();
  const toast = useToast();
  const [code, setCode] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    turnOff.mutate(code.replace(/\s/g, ''), {
      onSuccess: () => {
        toast(t('The two-step sign-in is off.'), 'success');
        onDone();
      },
    });
  };
  return (
    <Modal title={t('Turn off the two-step sign-in?')} onClose={onDone}>
      <form onSubmit={submit} className="flex flex-col gap-4 text-sm text-ink-soft">
        <p>{t('Then the password alone opens your account.')}</p>
        <CodeField value={code} onChange={setCode} error={turnOff.error?.message} />
        <div className="flex justify-end gap-2">
          <Button onClick={onDone}>{t('Cancel')}</Button>
          <Button type="submit" variant="danger" busy={turnOff.isPending}>
            {t('Turn off')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** A code of the app, or a spare code. */
export function CodeField({ value, onChange, error, hint }: { value: string; onChange: (code: string) => void; error?: string; hint?: string }) {
  return <TextField label={t('Code')} required autoFocus autoComplete="one-time-code" maxLength={20} value={value} onChange={(event) => onChange(event.target.value)} error={error} hint={hint} />;
}
