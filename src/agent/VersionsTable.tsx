import { Code, FileText, GitCompareArrows, Play, Workflow } from 'lucide-react';
import { useState } from 'react';
import type { Version } from '../api/types';
import { Menu, Pager, SearchBox, StageBadge, Table, Td, Th, VerdictBadge, type MenuItem } from '../components/ui';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import { t } from '../i18n';
import { formatAgo, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { ModelPlace, useModelPlace } from './ModelPlace';
import type { VersionResults } from './VersionResults';

const PAGE = 10;

export interface VersionActions {
  onDetails: (version: Version) => void;
  onCompare?: (version: Version) => void;
  onGate?: (version: Version) => void;
  onStudio?: (version: Version) => void;
  onUse: (version: Version) => void;
}

interface VersionsTableProps extends VersionActions {
  /** The newest first. */
  versions: Version[];
  results: VersionResults;
  selected: number;
  onChoose: (number: number) => void;
}

/** Every version with its result; a click makes it the one of the page (canvas: Agent). */
export function VersionsTable({ versions, results, selected, onChoose, ...actions }: VersionsTableProps) {
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const long = versions.length > PAGE;
  const words = search.trim().toLowerCase();
  const found = versions.filter((version) => textOf(version).includes(words));
  const start = AccuracyScale.start(results.rates);
  return (
    <>
      {long && (
        <div className="px-[18px] pb-3">
          <SearchBox
            label={t('Find a version')}
            value={search}
            onChange={(value) => {
              setSearch(value);
              setOffset(0);
            }}
          />
        </div>
      )}
      <Table aria-label={t('Versions')}>
        <thead>
          <tr>
            <Th className="pl-[18px]">{t('Version')}</Th>
            <Th>{t('Model and prompt')}</Th>
            <Th className="w-[28%]">{t('Accuracy, interval and limit')}</Th>
            <Th>p95</Th>
            <Th>{t('Result')}</Th>
            <Th>{t('Stage')}</Th>
            <Th>
              <span className="sr-only">{t('More')}</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {found.slice(offset, offset + PAGE).map((version) => (
            <VersionRow key={version.number} version={version} results={results} start={start} chosen={version.number === selected} onChoose={() => onChoose(version.number)} {...actions} />
          ))}
        </tbody>
      </Table>
      {found.length === 0 && <p className="border-t border-line px-[18px] py-4 text-[13px] text-ink-muted">{t('No version fits this search.')}</p>}
      {long && (
        <div className="px-[18px] py-2.5">
          <Pager offset={offset} limit={PAGE} total={found.length} onChange={setOffset} />
        </div>
      )}
    </>
  );
}

function textOf(version: Version): string {
  return [`v${version.number}`, version.label, version.spec.model, version.spec.prompt.name, version.created_by, version.last_gate, t(version.stage)].join(' ').toLowerCase();
}

interface VersionRowProps extends VersionActions {
  version: Version;
  results: VersionResults;
  start: number;
  chosen: boolean;
  onChoose: () => void;
}

function VersionRow({ version, results, start, chosen, onChoose, onDetails, onCompare, onGate, onStudio, onUse }: VersionRowProps) {
  const place = useModelPlace(version.spec.model);
  const p95 = results.p95(version.number);
  const newest = results.newest(version.number);
  const items: MenuItem[] = [
    { label: t('What is in it'), Icon: FileText, onSelect: () => onDetails(version) },
    ...(onGate && version.stage !== 'retired' ? [{ label: t('Run gate'), Icon: Play, onSelect: () => onGate(version) }] : []),
    ...(onCompare ? [{ label: t('Compare with another'), Icon: GitCompareArrows, onSelect: () => onCompare(version) }] : []),
    ...(onStudio ? [{ label: t('Open in Studio'), Icon: Workflow, onSelect: () => onStudio(version) }] : []),
    { label: t('Use it'), Icon: Code, onSelect: () => onUse(version) },
  ];
  return (
    <tr aria-current={chosen || undefined} onClick={(event) => !(event.target as HTMLElement).closest('button, a') && onChoose()} className={cn('cursor-pointer transition-colors', chosen ? 'bg-raised/70' : 'hover:bg-raised/40')}>
      <Td className="pl-[18px]">
        <button type="button" onClick={onChoose} aria-pressed={chosen} className="font-semibold text-strong hover:underline">
          v{version.number}
        </button>
      </Td>
      <Td>
        <span className="flex items-center gap-2.5">
          <ModelPlace bare place={place} />
          <span className="flex min-w-0 flex-col">
            <span className="break-words text-ink">
              {version.spec.model} · {version.spec.prompt.name}@{version.spec.prompt.version ?? '1'}
            </span>
            <span className="text-xs text-ink-muted">{[version.label, formatAgo(version.created_at), version.created_by].filter(Boolean).join(' · ')}</span>
          </span>
        </span>
      </Td>
      <Td className="pr-5">
        <Accuracy rate={results.rate(version.number)} start={start} none={version.last_gate || newest ? t('no rate') : t('no gate yet')} />
      </Td>
      <Td className="font-mono whitespace-nowrap">{p95 === undefined ? '–' : formatSeconds(p95)}</Td>
      <Td>{newest || version.last_gate ? <VerdictBadge verdict={newest ? newest.verdict : version.last_gate} /> : '–'}</Td>
      <Td>
        <StageBadge stage={version.stage} />
      </Td>
      <Td className="pr-3">
        <Menu label={t('More for v{0}', version.number)} items={items} />
      </Td>
    </tr>
  );
}
