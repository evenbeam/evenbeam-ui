import { ArrowRightLeft, ChevronDown, ChevronUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import type { StudioNode } from './model';
import { nodeTag } from './nodeTag';

export type PanelTab = 'answers' | 'settings' | 'times';

interface StudioPanelProps {
  /** The chosen node; undefined: the panel is about the whole workflow. */
  node?: StudioNode;
  title: string;
  tab: PanelTab;
  /** The name of the first tab: the answers so far or the result. */
  answers: string;
  /** The tabs that have something to show. */
  has: Record<PanelTab, boolean>;
  note?: ReactNode;
  open: boolean;
  onOpen: (open: boolean) => void;
  onTab: (tab: PanelTab) => void;
  /** Opens what went in and came out of the chosen node. */
  onData?: () => void;
  children: ReactNode;
}

/** The lower part of the board: answers, settings of the chosen node and times. */
export function StudioPanel({ node, title, tab, answers, has, note, open, onOpen, onTab, onData, children }: StudioPanelProps) {
  const tabs: { key: PanelTab; label: string }[] = [
    { key: 'answers', label: answers },
    { key: 'settings', label: t('Settings') },
    { key: 'times', label: t('Times') },
  ];
  const tag = node && nodeTag(node.data.spec.category);
  return (
    <section aria-label={t('Node settings')} className="border-t border-line bg-surface">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 pr-4 pl-6">
        <h2 className="flex items-baseline gap-2.5 font-semibold text-strong">
          {tag && tab === 'settings' && (
            <span className="text-[11px] font-bold tracking-[.04em] uppercase" style={{ color: tag.colour }}>
              {tag.label}
            </span>
          )}
          {title}
        </h2>
        <div role="tablist" aria-label={t('Parts of the panel')} className="flex gap-0.5 rounded-[9px] border border-line bg-canvas/60 p-[3px]">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={open && tab === key}
              disabled={!has[key]}
              onClick={() => {
                onTab(key);
                onOpen(true);
              }}
              className={cn('min-h-7 rounded-md px-3 text-[13px] font-medium disabled:opacity-45', open && tab === key ? 'bg-chip text-chip-ink' : 'text-ink-muted enabled:hover:text-ink')}
            >
              {label}
            </button>
          ))}
        </div>
        {onData && (
          <Button size="sm" variant="ghost" onClick={onData}>
            <ArrowRightLeft aria-hidden className="size-3.5" /> {t('Input and output')}
          </Button>
        )}
        <span className="flex-1" />
        <span className="text-xs text-ink-muted">{note}</span>
        <button type="button" aria-expanded={open} aria-label={open ? t('Close the lower part') : t('Open the lower part')} onClick={() => onOpen(!open)} className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-raised hover:text-ink">
          {open ? <ChevronDown aria-hidden className="size-4" /> : <ChevronUp aria-hidden className="size-4" />}
        </button>
      </div>
      {open && <div className="border-t border-line">{children}</div>}
    </section>
  );
}

/** Two sides of the panel: a short answer on the left, the lines on the right. */
export function PanelSplit({ left, children }: { left: ReactNode; children: ReactNode }) {
  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="flex flex-col gap-3 border-b border-line px-6 py-[18px] lg:border-r lg:border-b-0">{left}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
