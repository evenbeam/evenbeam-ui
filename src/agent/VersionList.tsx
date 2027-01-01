import { useState } from 'react';
import { ModelPlace, useModelPlace } from './ModelPlace';
import type { Version } from '../api/types';
import { Card, EmptyState, Eyebrow, Mono, Pager, SearchBox, StageBadge, VerdictBadge } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';

const PAGE = 10;

/** The versions that matter now on top, then the others in pages; a click selects one. */
export function VersionList({ versions, selected, onChoose }: { versions: Version[]; selected: number; onChoose: (number: number) => void }) {
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const long = versions.length > PAGE;
  const words = search.trim().toLowerCase();
  const inUse = long && !words ? versions.filter((version) => version.stage === 'production' || version.stage === 'candidate') : [];
  const others = versions.filter((version) => !inUse.includes(version) && (!words || textOf(version).includes(words)));
  const shown = long ? others.slice(offset, offset + PAGE) : others;
  const row = (version: Version) => <VersionRow key={version.number} version={version} chosen={version.number === selected} onChoose={() => onChoose(version.number)} />;
  return (
    <Card className="flex flex-col gap-4 p-5">
      {long && (
        <SearchBox
          label={t('Find a version')}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setOffset(0);
          }}
        />
      )}
      {inUse.length > 0 && (
        <section className="flex flex-col gap-2">
          <Eyebrow>{t('In use now')}</Eyebrow>
          <ul aria-label={t('Versions in use')} className="flex flex-col gap-2">
            {inUse.map(row)}
          </ul>
        </section>
      )}
      <section className="flex flex-col gap-2">
        {inUse.length > 0 && <Eyebrow>{t('Other versions')}</Eyebrow>}
        <ul aria-label={t('Versions')} className="flex flex-col gap-2">
          {shown.map(row)}
        </ul>
        {words && others.length === 0 && <EmptyState title={t('No version fits this search.')} />}
      </section>
      {long && <Pager offset={offset} limit={PAGE} total={others.length} onChange={setOffset} />}
    </Card>
  );
}

function textOf(version: Version): string {
  return [`v${version.number}`, version.label, version.spec.model, version.spec.prompt.name, version.created_by, version.last_gate, t(version.stage)].join(' ').toLowerCase();
}

function VersionRow({ version, chosen, onChoose }: { version: Version; chosen: boolean; onChoose: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onChoose}
        aria-current={chosen || undefined}
        className={cn(
          'flex w-full flex-wrap items-center gap-3 rounded-xl border bg-well px-4 py-3 text-left text-sm transition-colors',
          chosen ? 'border-primary-500' : 'border-line hover:border-line-strong',
        )}
      >
        <Mono className="w-10 font-semibold text-strong">v{version.number}</Mono>
        {version.label && <span className="max-w-40 truncate font-semibold text-strong">{version.label}</span>}
        <span className="flex min-w-48 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5 text-[13px]">
            <VersionPlace version={version} />
            <span className="truncate">
              {version.spec.model} · {version.spec.prompt.name}@{version.spec.prompt.version ?? '1'}
            </span>
          </span>
          <span className="text-xs text-ink-muted">
            {formatAgo(version.created_at)} · {version.created_by ?? t('unknown')} · <Mono className="text-xs">{version.content_hash.slice(0, 7)}</Mono>
          </span>
        </span>
        {version.last_gate ? <VerdictBadge verdict={version.last_gate} /> : <span className="text-xs text-ink-muted">{t('no gate')}</span>}
        <span className="min-w-[84px]">
          <StageBadge stage={version.stage} />
        </span>
      </button>
    </li>
  );
}

function VersionPlace({ version }: { version: Version }) {
  return <ModelPlace bare place={useModelPlace(version.spec.model)} />;
}
