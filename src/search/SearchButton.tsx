import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { t } from '../i18n';
import { SearchWindow } from './SearchWindow';

/** The search of the top bar. Ctrl K (or Cmd K) opens it on any page. */
export function SearchButton() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      event.preventDefault();
      setOpen((value) => !value);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  return (
    <>
      <button
        type="button"
        aria-label={t('Search')}
        aria-keyshortcuts="Control+K"
        onClick={() => setOpen(true)}
        className="flex size-9 shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] text-ink-muted transition-colors hover:text-ink lg:h-[34px] lg:w-[210px] lg:justify-start lg:border lg:border-line lg:bg-canvas/60 lg:px-2.5 lg:hover:border-line-strong"
      >
        <Search aria-hidden className="size-[18px] lg:size-[15px]" />
        <span className="hidden flex-1 text-left lg:inline">{t('Search')}</span>
        <kbd className="hidden rounded border border-line-strong px-1.5 font-sans text-[11px] lg:inline">Ctrl K</kbd>
      </button>
      {open && <SearchWindow onClose={() => setOpen(false)} />}
    </>
  );
}
