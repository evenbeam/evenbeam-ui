import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useAssets, useImports, usePrompts } from '../api/queries';
import { useAccess } from '../auth/session';
import { t } from '../i18n';
import { useInstalledLabs } from '../labs/installed';
import { cn } from '../lib/utils';
import { PANEL, PANEL_ROW, PanelText, PanelTitle } from './BarPanel';
import { isInside, NAVIGATION, type NavGroup, type NavItem } from './navigation';

const ITEM = 'relative flex h-14 items-center gap-1.5 px-[11px] text-sm font-medium whitespace-nowrap transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:transition-colors';
const ON = 'text-strong after:bg-primary-500';
const OFF = 'text-ink-muted hover:text-ink';

/** The menu groups the user may open: hidden pages and missing labs are left out. */
export function useNavGroups(): NavGroup[] {
  const access = useAccess();
  const labs = useInstalledLabs();
  return NAVIGATION.map((group) => ({
    ...group,
    items: group.items.filter((item) => (!item.visible || (access && item.visible(access))) && labs.isInstalled(item.lab)),
  })).filter((group) => group.items.length > 0);
}

/** The pages in the top bar; a thin amber line is under the open one. */
export function MainNav() {
  const groups = useNavGroups();
  const [open, setOpen] = useState<string | null>(null);
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);

  useEffect(() => setOpen(null), [pathname]);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (nav.current && !nav.current.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <nav ref={nav} aria-label={t('Main')} className="flex items-center" onKeyDown={(event) => event.key === 'Escape' && setOpen(null)}>
      {groups.map((group) => {
        const active = group.items.some((item) => isInside(item, pathname));
        if (group.items.length === 1) return <TopLink key={group.label} item={group.items[0]} active={active} />;
        return <TopMenu key={group.label} group={group} open={open === group.label} active={active} onToggle={() => setOpen(open === group.label ? null : group.label)} />;
      })}
    </nav>
  );
}

function TopLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <NavLink to={item.to} data-tour={item.to} className={cn(ITEM, active ? ON : OFF)}>
      {item.label}
    </NavLink>
  );
}

function TopMenu({ group, open, active, onToggle }: { group: NavGroup; open: boolean; active: boolean; onToggle: () => void }) {
  const id = `menu-${group.label.toLowerCase()}`;
  const columns = [...new Set(group.items.map((item) => item.column))];
  return (
    <div className="relative">
      <button type="button" data-tour={group.tour ?? group.items[0].to} aria-expanded={open} aria-controls={id} onClick={onToggle} className={cn(ITEM, active || open ? 'text-strong' : OFF, active && ON)}>
        {group.label}
        <ChevronDown aria-hidden className={cn('size-[13px] transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <div id={id} className={cn(PANEL, 'absolute top-full left-0 mt-2 flex gap-2', columns.length > 1 ? 'w-[590px]' : 'w-[330px]')}>
          {columns.map((column) => (
            <div key={column ?? ''} className="min-w-0 flex-1">
              {column && <PanelTitle>{column}</PanelTitle>}
              <ul>
                {group.items
                  .filter((item) => item.column === column)
                  .map((item) => (
                    <li key={item.to}>
                      <MenuLink item={item} id={id} />
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MenuLink({ item, id }: { item: NavItem; id: string }) {
  const { pathname } = useLocation();
  const hint = `${id}-${item.to}`;
  return (
    <NavLink to={item.to} aria-label={item.label} aria-describedby={item.hint ? hint : undefined} className={cn(PANEL_ROW, item.hint ? 'min-h-12' : 'min-h-[38px]')}>
      <PanelText icon={item.icon} name={item.label} note={item.hint && <span id={hint}>{item.hint}</span>} end={item.counts && <Count of={item.counts} />} on={isInside(item, pathname)} />
    </NavLink>
  );
}

/** How many things the page has. The menu asks for it when it opens. */
function Count({ of }: { of: NonNullable<NavItem['counts']> }) {
  return { dataset: <AssetCount kind="dataset" />, corpus: <AssetCount kind="corpus" />, prompt: <PromptCount />, import: <ImportCount /> }[of];
}

function AssetCount({ kind }: { kind: 'dataset' | 'corpus' }) {
  return <>{useAssets(kind).data?.length}</>;
}

function PromptCount() {
  return <>{usePrompts().data?.length}</>;
}

function ImportCount() {
  return <>{useImports().data?.length}</>;
}
