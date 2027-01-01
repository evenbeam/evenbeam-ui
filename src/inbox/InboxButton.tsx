import { CircleX, Clock, Inbox as InboxIcon } from 'lucide-react';
import { Link } from 'react-router';
import { t } from '../i18n';
import { PANEL, PANEL_ROW, PanelLine, PanelText } from '../layout/BarPanel';
import { usePopover } from '../layout/usePopover';
import { formatAge } from '../lib/format';
import { cn } from '../lib/utils';
import type { InboxItem } from './Inbox';
import { useInbox } from './useInbox';

const SHOWN = 5;
/** One line for an item that names a version. The others bring their own. */
const LINES: Partial<Record<InboxItem['kind'], string>> = {
  approve: t('Ready to go live'),
  rejected: t('Gate failed'),
  fails: t('Live, and its gate fails'),
  unchecked: t('Live, and not checked'),
};

/** The inbox in the top bar: the number of things that wait, and the first of them. */
export function InboxButton() {
  const { box, open, setOpen } = usePopover();
  const items = useInbox() ?? [];
  const count = items.length;
  const label = count ? t('Inbox: {0} waiting', count) : t('Inbox');
  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen(!open)} className="relative grid size-9 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-raised">
        <InboxIcon aria-hidden className="size-[18px]" />
        {count > 0 && (
          <span aria-hidden className="absolute top-0 right-0 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-primary-500 px-1 text-[10px] font-bold text-[#1e1b4b]">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label={t('Inbox')} className={cn(PANEL, 'fixed top-14 right-3 w-[360px] sm:absolute sm:top-full sm:right-0 sm:mt-2')}>
          <p className="flex items-baseline justify-between px-2.5 py-2">
            <span className="text-sm font-semibold text-strong">{t('Inbox')}</span>
            {count > SHOWN && <span className="text-xs text-ink-muted">{t('{0} of {1}', SHOWN, count)}</span>}
          </p>
          {count === 0 && <p className="px-2.5 pb-2 text-[13px] text-ink-muted">{t('Nothing waits for you.')}</p>}
          <ul>
            {items.slice(0, SHOWN).map((item) => (
              <li key={item.key}>
                <InboxLine item={item} />
              </li>
            ))}
          </ul>
          <PanelLine />
          <Link to="/inbox" onClick={() => setOpen(false)} className={cn(PANEL_ROW, 'min-h-[38px]')}>
            <PanelText icon={InboxIcon} name={t('Open the inbox')} />
          </Link>
        </div>
      )}
    </div>
  );
}

function InboxLine({ item }: { item: InboxItem }) {
  const bad = ['system', 'fails', 'rejected'].includes(item.kind);
  const Icon = bad ? CircleX : Clock;
  const line = item.version && LINES[item.kind];
  return (
    <Link to={`/inbox?item=${encodeURIComponent(item.key)}`} className={cn(PANEL_ROW, 'items-start py-2')}>
      <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', bad ? 'text-fail-bar' : 'text-link')} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium text-strong">{line ? `${item.version!.agent} v${item.version!.number}` : item.title}</span>
        <span className="truncate text-xs text-ink-muted">{line || item.detail}</span>
      </span>
      {item.at && <span className="shrink-0 text-xs text-ink-muted">{formatAge(item.at)}</span>}
    </Link>
  );
}
