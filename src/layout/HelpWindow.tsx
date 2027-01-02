import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Modal } from '../components/ui';
import { t } from '../i18n';
import { HelpIcons, useHelpIcons } from '../onboarding/HelpIcons';
import { PageHelp } from '../onboarding/pageHelp';
import { MenuTour } from '../tour/MenuTour';

const ROW = 'block w-full rounded-md py-1 text-left text-sm text-link hover:underline';

/** What the open page is for, and the ways to learn more. */
export function HelpWindow({ onClose }: { onClose: () => void }) {
  const { pathname } = useLocation();
  const [opened] = useState(pathname);
  const close = useRef(onClose);
  close.current = onClose;
  const navigate = useNavigate();
  const icons = useHelpIcons();
  const page = PageHelp.of(pathname);
  useEffect(() => {
    if (pathname !== opened) close.current();
  }, [pathname, opened]);

  return (
    <Modal title={t('Help')} onClose={onClose}>
      <div className="flex flex-col gap-2 text-sm">
        {page && (
          <p className="mb-1 rounded-lg bg-well p-3 text-[13px] leading-relaxed text-ink">
            <span className="font-semibold text-strong">{page.title}.</span> {page.text}
          </p>
        )}
        <Link to="/help" className={ROW}>
          {t('Documentation')}
        </Link>
        <button
          type="button"
          className={ROW}
          onClick={() => {
            onClose();
            navigate('/fleet');
            MenuTour.set(true);
          }}
        >
          {t('Show the menus again')}
        </button>
        <button type="button" className={ROW} onClick={() => HelpIcons.toggle()}>
          {icons ? t('Hide the help icons (?)') : t('Show the help icons (?)')}
        </button>
        <span className="pt-1 text-xs text-ink-muted">{t('Shortcut: press ? on any page')}</span>
      </div>
    </Modal>
  );
}
