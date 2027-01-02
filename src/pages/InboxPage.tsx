import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useFleet } from '../api/queries';
import { Card, Chips, EmptyState, ErrorState, PageHeader, Pager, Spinner } from '../components/ui';
import { InboxIcon, InboxThing, InboxVersion } from '../inbox/InboxDetail';
import { useInbox } from '../inbox/useInbox';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';

const PAGE = 25;
type Scope = 'mine' | 'team';

/** What waits for the user or the team; an item goes away when it is done (canvas: Inbox). */
export function InboxPage() {
  const fleet = useFleet();
  const mine = useInbox();
  const team = useInbox(true);
  const [params, setParams] = useSearchParams();
  const [offset, setOffset] = useState(0);
  const scope: Scope = params.get('scope') === 'team' ? 'team' : 'mine';
  const items = scope === 'team' ? team : mine;
  const chosen = items?.find((item) => item.key === params.get('item')) ?? items?.[0];
  const open = (change: { scope?: Scope; item?: string }) => {
    const next = new URLSearchParams(params);
    next.delete('item');
    if (change.item) next.set('item', change.item);
    if (change.scope) next.set('scope', change.scope);
    setParams(next, { replace: true });
  };
  const scopes = (
    <Chips
      label={t('Show')}
      value={scope}
      onChange={(value) => {
        open({ scope: value });
        setOffset(0);
      }}
      options={[
        { value: 'mine', label: t('For you {0}', mine?.length ?? 0) },
        { value: 'team', label: t('Whole team {0}', team?.length ?? 0) },
      ]}
    />
  );
  return (
    <Page>
      <PageHeader title={t('Inbox')} actions={scopes} />
      {fleet.error && <ErrorState error={fleet.error} />}
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        !fleet.error && (
          <Card>
            <EmptyState title={t('Nothing waits for you.')}>
              <CheckCircle2 aria-hidden className="mx-auto mt-1 size-5 text-done" />
            </EmptyState>
          </Card>
        )
      ) : (
        <div className="grid items-start gap-3.5 lg:grid-cols-[400px_minmax(0,1fr)]">
          <div className="flex flex-col gap-3.5">
            <Card className="overflow-hidden">
              <ul aria-label={t('Inbox')}>
                {items.slice(offset, offset + PAGE).map((item) => (
                  <li key={item.key} className="border-t border-line first:border-t-0">
                    <button
                      type="button"
                      aria-pressed={item === chosen}
                      onClick={() => open({ item: item.key })}
                      className={cn('flex min-h-[58px] w-full cursor-pointer items-center gap-3 px-[18px] py-2.5 text-left hover:bg-raised/45', item === chosen && 'bg-raised/70')}
                    >
                      <InboxIcon item={item} />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-[13px] font-semibold text-strong">{item.version ? `${item.version.agent} v${item.version.number}` : item.title}</span>
                        <span className="text-xs text-ink-muted" title={item.detail}>
                          <span className="line-clamp-1">{item.detail}</span>
                        </span>
                      </span>
                      {item.version?.gate && <span className="shrink-0 text-xs text-ink-muted">{formatAgo(item.version.gate.created_at)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
            <Pager offset={offset} limit={PAGE} total={items.length} onChange={setOffset} />
          </div>
          {chosen && (chosen.version ? <InboxVersion key={chosen.key} item={chosen} version={chosen.version} /> : <InboxThing key={chosen.key} item={chosen} />)}
        </div>
      )}
    </Page>
  );
}
