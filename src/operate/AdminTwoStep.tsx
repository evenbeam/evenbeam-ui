import { useOperation, useSaveOperation } from '../api/platform';
import { useMe } from '../auth/session';
import { Card, CardHeader, SelectField, useToast } from '../components/ui';
import { t } from '../i18n';

/** Every admin needs the two-step sign-in, or each one decides. */
export function AdminTwoStep() {
  const settings = useOperation().data;
  const me = useMe().data;
  const save = useSaveOperation();
  const toast = useToast();
  const on = settings?.admin_two_step ?? false;
  return (
    <Card>
      <CardHeader title={t('Security')} />
      <div className="grid gap-4 border-t border-line p-[18px]">
        <SelectField
          label={t('Two-step sign-in for admins')}
          hint={!on && !me?.two_step ? t('Turn on your own in your profile first. Without it you lose your admin rights.') : t('An admin without it has no admin rights until it is on.')}
          value={on ? 'all' : 'own'}
          disabled={!settings || save.isPending || (!on && !me?.two_step)}
          onChange={(event) =>
            save.mutate({ admin_two_step: event.target.value === 'all' }, { onSuccess: () => toast(t('Saved, in use now.'), 'success'), onError: (error) => toast(error.message, 'error') })
          }
        >
          <option value="own">{t('Each admin decides')}</option>
          <option value="all">{t('Every admin needs it')}</option>
        </SelectField>
      </div>
    </Card>
  );
}
