import { useLocation } from 'react-router';
import { LinkTabs } from '../components/ui';
import { t } from '../i18n';
import { StudioStart } from '../studio/StudioStart';

/** The two boards of the Studio: the agent itself, and tests built from nodes.
 * ``version`` is the agent version of the page ("project/slug@v3"): the test
 * board starts from it, one time, and the flow page shows it. ``run`` is a
 * gate run of that version: the test board opens it. */
export function StudioTabs({ version, run }: { version?: string | null; run?: string | null }) {
  const { pathname } = useLocation();
  const flow = pathname.startsWith('/studio/flow');
  return (
    <LinkTabs
      label={t('Studio pages')}
      items={[
        { label: t('Agent flow'), to: StudioStart.flow(version), active: flow },
        { label: t('Test workflow'), to: run ? `/studio?run=${run}` : StudioStart.address(version), active: !flow },
      ]}
    />
  );
}
