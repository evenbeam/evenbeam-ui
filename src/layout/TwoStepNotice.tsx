import { ShieldCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { t } from '../i18n';

/** An admin without the two-step sign-in has no admin rights when the platform asks for it. */
export function TwoStepNotice() {
  const { pathname } = useLocation();
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 border-b border-line bg-amber-soft px-4 py-2 text-[13px] text-ink">
      <ShieldCheck aria-hidden className="size-4 text-link" />
      <span>{t('Your admin rights wait: turn on the two-step sign-in first.')}</span>
      {pathname !== '/profile' && (
        <Link to="/profile" className="font-semibold text-link hover:underline">
          {t('Turn it on')}
        </Link>
      )}
    </div>
  );
}
