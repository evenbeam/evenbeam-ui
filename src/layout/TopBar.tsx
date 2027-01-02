import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { BrandMark } from '../components/ui';
import { t } from '../i18n';
import { InboxButton } from '../inbox/InboxButton';
import { cn } from '../lib/utils';
import { useSelectedProject } from '../projects/ProjectContext';
import { ProjectPicker } from '../projects/ProjectPicker';
import { TokenRing } from '../projects/TokenRing';
import { SearchButton } from '../search/SearchButton';
import { MainNav, useNavGroups } from './MainNav';
import { isInside } from './navigation';
import { UserMenu } from './UserMenu';

/**
 * The top bar of every signed-in page (canvas: Header). Left: the project.
 * Middle: the pages. Right: search, tokens, inbox and account. On a narrow
 * window the pages are in the panel of the menu button.
 */
export function TopBar() {
  const [open, setOpen] = useState(false);
  const selected = useSelectedProject();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[var(--eb-glass)] backdrop-blur-md">
      <div className="flex h-14 items-center px-4 sm:px-6">
        <Link to="/fleet" className="flex shrink-0 items-center rounded-lg" aria-label={t('Evenbeam home')}>
          <BrandMark className="size-6 text-strong" />
        </Link>
        <span aria-hidden className="mr-1.5 ml-3.5 text-lg text-ink-muted/60">
          /
        </span>
        <ProjectPicker />
        <span aria-hidden className="mx-3 hidden h-5 w-px bg-line-strong xl:block" />
        <div className="hidden shrink-0 xl:block">
          <MainNav />
        </div>
        <span className="flex-1" />
        <div className="flex items-center gap-x-3 sm:gap-x-4">
          <SearchButton />
          <TokenRing project={selected} />
          <InboxButton />
          <UserMenu />
          <button
            type="button"
            data-tour="menu"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? t('Close menu') : t('Open menu')}
            onClick={() => setOpen(!open)}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-ink transition-colors hover:bg-raised xl:hidden"
          >
            {open ? <X aria-hidden className="size-[18px]" /> : <Menu aria-hidden className="size-[18px]" />}
          </button>
        </div>
      </div>
      {open && <MobileMenu />}
    </header>
  );
}

/** The panel of the menu button on narrow windows: every group as a list. */
function MobileMenu() {
  const groups = useNavGroups();
  const { pathname } = useLocation();
  return (
    <div id="mobile-menu" className="eb-pop max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-line bg-pop px-4 pt-3 pb-5 sm:px-6 xl:hidden">
      <nav aria-label={t('Main')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            <span className="px-2.5 pb-1 text-xs text-ink-muted">{group.label}</span>
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn('flex min-h-10 items-center gap-3 rounded-lg px-2.5 text-sm transition-colors hover:bg-raised', isInside(item, pathname) ? 'font-semibold text-link' : 'text-ink')}
              >
                <item.icon aria-hidden className="size-[17px] shrink-0 text-ink-muted" />
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
    </div>
  );
}
