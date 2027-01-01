import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { api } from '../api/client';
import { keys } from '../api/queries';
import type { AuditEntry } from '../api/types';
import { Button, Card, Chips, EmptyState, ErrorState, Mono, PageHeader, SearchBox, SelectInput, Spinner, TextField, useToast } from '../components/ui';
import { I18n, t } from '../i18n';
import { Page } from '../layout/AppShell';
import { formatDate, formatDay } from '../lib/format';
import { AuditWords } from '../operate/AuditWords';
import { SecurityAlerts } from '../operate/SecurityAlerts';
import { useDebounced } from '../studio/useDebounced';

const PAGE_SIZE = 50;
const AREAS = ['', 'releases', 'gates', 'access', 'providers'] as const;
type Area = (typeof AREAS)[number];
const AREA_LABEL: Record<Area, string> = { '': t('Everything'), releases: t('Releases'), gates: t('Gates'), access: t('Access'), providers: t('Providers') };
const NO_FILTER = { search: '', area: '' as Area, days: '7', from: '', to: '' };
const CLOCK = new Intl.DateTimeFormat(I18n.language, { hour: '2-digit', minute: '2-digit', hour12: false });

/** The start of a day on this computer, or of a day after it; '' has no start. */
function dayStart(day: string, later = 0): string | undefined {
  if (!day) return undefined;
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date + later).toISOString();
}

/** The start of the day, so many days back. */
function daysBack(days: number): string {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days + 1);
  return start.toISOString();
}

/** Who did what, in sentences under each day (canvas: Audit log). */
export function AuditPage() {
  const toast = useToast();
  const [filter, setFilter] = useState(NO_FILTER);
  // The ids that start each page we saw: the API pages with "older than this id".
  const [cursors, setCursors] = useState<(number | undefined)[]>([undefined]);
  const before = cursors[cursors.length - 1];
  const search = useDebounced(filter.search.trim(), 300);
  const wanted = { ...filter, search };
  const query = {
    area: filter.area || undefined,
    search: search || undefined,
    since: filter.days === 'choose' ? dayStart(filter.from) : filter.days ? daysBack(Number(filter.days)) : undefined,
    until: filter.days === 'choose' ? dayStart(filter.to, 1) : undefined,
  };
  const entries = useQuery({
    queryKey: keys.audit(wanted, before),
    queryFn: async (): Promise<AuditEntry[]> => (await api.GET('/api/v1/audit', { params: { query: { ...query, limit: PAGE_SIZE + 1, before } } })).data ?? [],
    placeholderData: keepPreviousData,
  });
  const shown = entries.data?.slice(0, PAGE_SIZE) ?? [];
  const more = (entries.data?.length ?? 0) > PAGE_SIZE;
  const page = cursors.length;
  const change = (part: Partial<typeof NO_FILTER>) => {
    setFilter({ ...filter, ...part });
    setCursors([undefined]);
  };
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api.GET('/api/v1/audit', { params: { query: { ...query, limit: 1000 } } });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([AuditWords.csv(data ?? [])], { type: 'text/csv' }));
      link.download = 'audit-log.csv';
      link.click();
      URL.revokeObjectURL(link.href);
      if (data?.length === 1000) toast(t('The file has the newest 1,000 entries. Choose fewer days for the others.'), 'success');
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page>
      <PageHeader
        title={t('Audit log')}
        actions={
          <Button busy={saving} disabled={shown.length === 0} onClick={() => void save()}>
            <Download aria-hidden className="size-4" /> {t('Export')}
          </Button>
        }
      />
      <SecurityAlerts onShow={(action) => change({ ...NO_FILTER, search: action })} />
      <div className="flex flex-wrap items-end gap-3">
        <SearchBox label={t('Person, agent or action')} value={filter.search} onChange={(text) => change({ search: text })} />
        <Chips label={t('What')} value={filter.area} onChange={(area) => change({ area })} options={AREAS.map((value) => ({ value, label: AREA_LABEL[value] }))} />
        <span className="flex-1" />
        {filter.days === 'choose' && (
          <>
            <TextField label={t('From day')} type="date" max={filter.to || undefined} value={filter.from} onChange={(event) => change({ from: event.target.value })} />
            <TextField label={t('To day')} type="date" min={filter.from || undefined} value={filter.to} onChange={(event) => change({ to: event.target.value })} />
          </>
        )}
        <span className="flex items-center gap-2.5 text-[13px] text-ink-muted">
          {t('Days')}
          <SelectInput label={t('Days')} className="w-40" value={filter.days} onChange={(event) => change({ days: event.target.value })}>
            <option value="7">{t('Last 7 days')}</option>
            <option value="30">{t('Last 30 days')}</option>
            <option value="">{t('All days')}</option>
            <option value="choose">{t('Choose the days')}</option>
          </SelectInput>
        </span>
      </div>
      <Card className="overflow-hidden">
        {entries.error ? (
          <div className="p-4">
            <ErrorState error={entries.error} />
          </div>
        ) : entries.isPending ? (
          <Spinner />
        ) : shown.length === 0 ? (
          <EmptyState title={t('No entries.')} />
        ) : (
          AuditWords.days(shown).map((day, index) => <Day key={day.key} first={index === 0} entries={day.entries} />)
        )}
        {(page > 1 || more) && (
          <nav aria-label={t('Audit pages')} className="flex items-center justify-end gap-3 border-t border-line px-5 py-3 text-sm text-ink-muted">
            <span>{t('Page {0}', page)}</span>
            <Button size="sm" disabled={page === 1} onClick={() => setCursors(cursors.slice(0, -1))}>
              {t('Newer')}
            </Button>
            <Button size="sm" disabled={!more || entries.isPlaceholderData} onClick={() => setCursors([...cursors, shown[shown.length - 1].id])}>
              {t('Older')}
            </Button>
          </nav>
        )}
      </Card>
    </Page>
  );
}

function dayName(at: string): string {
  const day = new Date(at).toDateString();
  const today = new Date();
  if (day === today.toDateString()) return t('Today');
  today.setDate(today.getDate() - 1);
  return day === today.toDateString() ? t('Yesterday') : formatDay(at);
}

/** One day of the log; a click on a line shows the record as it is kept. */
function Day({ entries, first }: { entries: AuditEntry[]; first: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const name = dayName(entries[0].at);
  return (
    <section aria-label={name} className={first ? undefined : 'border-t border-line'}>
      <h2 className="px-[18px] pt-4 pb-2 text-[15px] font-semibold text-strong">{name}</h2>
      <ul className="text-[13px]">
        {entries.map((entry) => {
          const { before, name: thing, after } = AuditWords.of(entry);
          return (
            <li key={entry.id} className="border-t border-line">
                <button
                  type="button"
                  aria-expanded={open === entry.id}
                  onClick={() => setOpen(open === entry.id ? null : entry.id)}
                  className="grid min-h-11 w-full cursor-pointer grid-cols-[3.5rem_1fr] items-center gap-x-4 gap-y-0.5 px-[18px] py-2.5 text-left transition-colors hover:bg-raised sm:grid-cols-[4rem_8rem_minmax(0,1fr)_minmax(0,18rem)]"
                >
                  <span className="text-ink-muted tabular-nums">{CLOCK.format(new Date(entry.at))}</span>
                  <span className="truncate text-ink">{entry.actor ?? t('system')}</span>
                  <span className="col-start-2 min-w-0 break-words text-ink-soft sm:col-start-auto">
                    {before}
                    {thing && <b className="font-semibold text-strong">{thing}</b>}
                    {after}
                  </span>
                  <span className="col-start-2 min-w-0 break-words text-ink-muted sm:col-start-auto">{entry.reason}</span>
                </button>
                {open === entry.id && (
                  <dl className="eb-pop grid grid-cols-[6rem_1fr] gap-x-4 gap-y-1.5 border-t border-line bg-canvas/60 px-[18px] py-3 text-xs text-ink-muted sm:pl-[6.1rem]">
                    <dt>{t('Time')}</dt>
                    <dd className="text-ink">{formatDate(entry.at)}</dd>
                    <dt>{t('Action')}</dt>
                    <dd>
                      <Mono>{entry.action}</Mono>
                    </dd>
                    <dt>{t('Target')}</dt>
                    <dd>
                      <Mono className="break-all">{entry.target}</Mono>
                    </dd>
                    {Object.keys(entry.detail).length > 0 && (
                      <>
                        <dt>{t('Details')}</dt>
                        <dd>
                          <Mono className="break-all whitespace-pre-wrap">{JSON.stringify(entry.detail)}</Mono>
                        </dd>
                      </>
                    )}
                  </dl>
                )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
