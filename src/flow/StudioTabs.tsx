import { useLocation } from 'react-router';
import { LinkTabs } from '../components/ui';
import { t } from '../i18n';

/** The two boards of the Studio: the agent itself, and tests built from nodes. */
export function StudioTabs() {
  const { pathname } = useLocation();
  const flow = pathname.startsWith('/studio/flow');
  return (
    <LinkTabs
      label={t('Studio pages')}
      items={[
        { label: t('Agent flow'), to: '/studio/flow', active: flow },
        { label: t('Test workflow'), to: '/studio', active: !flow },
      ]}
    />
  );
}
