import { useOperation, useSaveOperation } from '../api/platform';
import { useMe } from '../auth/session';
import { CardHeader, SelectInput, useToast } from '../components/ui';
import { t } from '../i18n';
import { SettingLine } from './SettingLine';

/** Every admin needs the two-step sign-in, or each one decides. */
export function AdminTwoStep() {
  const settings = useOperation().data;
  const me = useMe().data;
  const save = useSaveOperation();
  const toast = useToast();
  const on = settings?.admin_two_step ?? false;
  return (
    <>
      <CardHeader title={t('Security')} />
      <SettingLine label={t('Two-step sign-in for admins')} hint={!on && !me?.two_step ? t('Turn on your own in your profile first. Without it you lose your admin rights.') : t('An admin without it has no admin rights until it is on.')}>
        <SelectInput
          label={t('Two-step sign-in for admins')}
          className="w-full"
          value={on ? 'all' : 'own'}
          disabled={!settings || save.isPending || (!on && !me?.two_step)}
          onChange={(event) =>
            save.mutate({ admin_two_step: event.target.value === 'all' }, { onSuccess: () => toast(t('Saved, in use now.'), 'success'), onError: (error) => toast(error.message, 'error') })
          }
        >
          <option value="own">{t('Each admin decides')}</option>
          <option value="all">{t('Every admin needs it')}</option>
        </SelectInput>
      </SettingLine>
    </>
  );
}
