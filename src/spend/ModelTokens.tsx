import { useState } from 'react';
import { ModelName } from '../agent/ModelPlace';
import type { ModelTokenReport, ModelTokens as Row } from '../api/types';
import { Button, Card, CardHeader, EmptyState, ErrorState, Progress, SearchBox, Spinner, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { useModelTokens } from './api';
import { ModelLimitWindow } from './ModelLimitWindow';

const COLOURS = ['bg-emerald-400', 'bg-violet-400', 'bg-sky-400', 'bg-amber-400', 'bg-rose-400', 'bg-teal-400'];
/** The table of people has room for so many models. */
const WIDE = 5;

/** What each model used today and what its limits still give, for the platform admin. */
export function ModelTokens() {
  const report = useModelTokens();
  if (report.error) return <ErrorState error={report.error} />;
  return report.data ? <Report report={report.data} /> : <Spinner />;
}

function Report({ report }: { report: ModelTokenReport }) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const shown = report.models.filter((row) => nameOf(row.model).toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <>
      <Shares models={report.models} />
      <Card className="overflow-hidden">
        <CardHeader
          title={t('Models')}
          note={t('Resets at 00:00 UTC.')}
          actions={
            <>
              <SearchBox label={t('Find a model')} value={search} onChange={setSearch} />
              <Button onClick={() => setEditing('')}>{t('Set a limit')}</Button>
            </>
          }
        />
        {shown.length === 0 ? (
          <EmptyState title={t('No model worked today and none has a limit.')} />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>{t('Model')}</Th>
                <Th>{t('Used today')}</Th>
                <Th>{t('Left today')}</Th>
                <Th>{t('Requests')}</Th>
                <Th>
                  <span className="sr-only">{t('Actions')}</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <ModelRow key={row.model} row={row} onEdit={() => setEditing(row.model)} />
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <PeopleByModel models={report.models.filter((row) => row.tokens_today > 0)} />
      {editing !== null && <ModelLimitWindow row={report.models.find((row) => row.model === editing)} onDone={() => setEditing(null)} />}
    </>
  );
}

function nameOf(model: string) {
  return model || t('Model not known');
}

function Shares({ models }: { models: Row[] }) {
  const used = models.filter((row) => row.tokens_today > 0);
  const all = used.reduce((sum, row) => sum + row.tokens_today, 0);
  const people = new Set(used.flatMap((row) => Object.keys(row.people).filter(Boolean))).size;
  if (all === 0) return null;
  return (
    <Card className="flex flex-col gap-3.5 px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-strong">{t('{0} tokens today', all.toLocaleString())}</h2>
        <span className="text-[13px] text-ink-muted">{t('{0} people, {1} models', people, used.length)}</span>
      </div>
      <div aria-hidden className="flex h-4 gap-[3px]">
        {used.map((row, at) => (
          <span key={row.model} className={`min-w-1 rounded-[5px] ${COLOURS[at % COLOURS.length]}`} style={{ flex: row.tokens_today }} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
        {used.map((row, at) => (
          <li key={row.model} className="flex items-center gap-2">
            <span aria-hidden className={`size-2.5 rounded-[3px] ${COLOURS[at % COLOURS.length]}`} />
            {nameOf(row.model)} <span className="text-xs text-ink-muted">{Math.round((row.tokens_today * 100) / all)}%</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ModelRow({ row, onEdit }: { row: Row; onEdit: () => void }) {
  return (
    <tr>
      <Td>{row.model ? <ModelName name={row.model} /> : <span className="text-ink-muted">{nameOf('')}</span>}</Td>
      <Td>
        <span className="font-semibold text-strong tabular-nums">{row.tokens_today.toLocaleString()}</span>
      </Td>
      <Td>
        <Left row={row} />
      </Td>
      <Td className="tabular-nums">{row.requests_today.toLocaleString()}</Td>
      <Td>
        {row.model && (
          <Button size="sm" aria-label={t('Change the limit of {0}', row.model)} onClick={onEdit}>
            {t('Limit')}
          </Button>
        )}
      </Td>
    </tr>
  );
}

function Left({ row }: { row: Row }) {
  const all = row.limit?.tokens_for_all ?? null;
  const each = row.limit?.tokens_per_person ?? null;
  const some = row.limit ? Object.keys(row.limit.people ?? {}).length + Object.keys(row.limit.projects ?? {}).length : 0;
  if (all === null && each === null && some === 0) return <span className="text-ink-muted">{t('no limit')}</span>;
  return (
    <div className="flex flex-col gap-1">
      {all !== null && <LeftOf used={row.tokens_today} most={all} label={nameOf(row.model)} />}
      {each !== null && <span className="text-xs text-ink-muted">{t('{0} for each person', each.toLocaleString())}</span>}
      {some > 0 && <span className="text-xs text-ink-muted">{t('{0} own limits', some)}</span>}
    </div>
  );
}

function LeftOf({ used, most, label }: { used: number; most: number; label: string }) {
  const left = Math.max(0, most - used);
  const share = most ? left / most : 0;
  return (
    <div className="flex flex-col gap-1">
      <span className="tabular-nums">
        {left.toLocaleString()} <span className="text-xs text-ink-muted">{t('of {0}', most.toLocaleString())}</span>
      </span>
      <Progress value={share} tone={share <= 0.1 ? 'fail' : share <= 0.25 ? 'amber' : 'pass'} label={t('Left of {0}', label)} />
    </div>
  );
}

function PeopleByModel({ models }: { models: Row[] }) {
  const wide = models.slice(0, WIDE);
  const totals = new Map<string, number>();
  for (const row of models) for (const [name, tokens] of Object.entries(row.people)) totals.set(name, (totals.get(name) ?? 0) + tokens);
  if (totals.size === 0) return null;
  const people = [...totals].sort((a, b) => b[1] - a[1]);
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Who used which model')} note={models.length > WIDE ? t('The {0} models with the most tokens.', WIDE) : undefined} />
      <Table>
        <thead>
          <tr>
            <Th>{t('Username')}</Th>
            {wide.map((row) => (
              <Th key={row.model}>{nameOf(row.model)}</Th>
            ))}
            <Th>{t('All models')}</Th>
          </tr>
        </thead>
        <tbody>
          {people.map(([name, all]) => (
            <tr key={name}>
              <Td>
                <span className="font-semibold text-strong">{name || t('Nobody: nightly checks and the live address')}</span>
              </Td>
              {wide.map((row) => (
                <Td key={row.model}>
                  <PersonCell row={row} name={name} />
                </Td>
              ))}
              <Td className="font-semibold text-strong tabular-nums">{all.toLocaleString()}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function PersonCell({ row, name }: { row: Row; name: string }) {
  const used = row.people[name] ?? 0;
  const most = name ? (row.limit?.people?.[name] ?? row.limit?.tokens_per_person ?? null) : null;
  if (most !== null) return <LeftOf used={used} most={most} label={`${row.model}, ${name}`} />;
  return used ? <span className="tabular-nums">{used.toLocaleString()}</span> : <span className="text-ink-muted">–</span>;
}
