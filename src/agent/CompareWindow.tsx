import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { GateRun, Version } from '../api/types';
import { Button, Modal, SearchBox, VerdictBadge, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { formatPercent } from '../lib/format';
import { cn } from '../lib/utils';
import { latestPair } from './LastPair';
import type { VersionResults } from './VersionResults';

interface CompareWindowProps {
  versions: Version[];
  gates: GateRun[];
  results: VersionResults;
  from: number;
  to: number;
  onClose: () => void;
}

/** Two lists side by side: from which version to which one (canvas: Compare two versions). */
export function CompareWindow({ versions, gates, results, from, to, onClose }: CompareWindowProps) {
  const navigate = useNavigate();
  const [a, setA] = useState(from);
  const [b, setB] = useState(to);
  const of = (number: number) => gates.filter((gate) => gate.version.endsWith(`@v${number}`));
  const pair = latestPair(of(a), of(b));
  const open = () => {
    if (!pair) return;
    onClose();
    navigate(`/gates/compare?a=${pair[0].id}&b=${pair[1].id}`);
  };
  return (
    <Modal size="md" title={t('Compare two versions')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Side label={t('From')} versions={versions} results={results} value={a} onChange={setA} />
          <Side label={t('To')} versions={versions} results={results} value={b} onChange={setB} />
        </div>
        {!pair && <p className="text-[13px] text-warn">{a === b ? t('Choose two different versions.') : t('The two versions need a finished gate of the same suite.')}</p>}
        <WindowFoot onCancel={onClose}>
          <Button variant="primary" disabled={!pair || a === b} onClick={open}>
            {t('Compare')}
          </Button>
        </WindowFoot>
      </div>
    </Modal>
  );
}

function Side({ label, versions, results, value, onChange }: { label: string; versions: Version[]; results: VersionResults; value: number; onChange: (number: number) => void }) {
  const [search, setSearch] = useState('');
  const words = search.trim().toLowerCase();
  const shown = versions.filter((version) => [`v${version.number}`, version.label, version.spec.model, t(version.stage)].join(' ').toLowerCase().includes(words));
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-[13px] text-ink-muted">{label}</legend>
      {versions.length > 3 && <SearchBox label={t('Find a version')} value={search} onChange={setSearch} />}
      <div className="flex max-h-72 flex-col gap-2 overflow-y-auto">
        {shown.map((version) => {
          const rate = results.rate(version.number);
          const gate = results.newest(version.number);
          return (
            <label key={version.number} className={cn('flex cursor-pointer items-center gap-3 rounded-[10px] border bg-canvas px-3.5 py-2.5 text-[13px]', version.number === value ? 'border-primary-500' : 'border-line hover:border-line-strong')}>
              <input type="radio" name={label} checked={version.number === value} onChange={() => onChange(version.number)} className="accent-[#f59e0b]" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold text-strong">v{version.number}</span>
                <span className="truncate text-xs text-ink-muted">{[t(version.stage), rate && formatPercent(rate.rate.proportion, 0)].filter(Boolean).join(', ')}</span>
              </span>
              {gate && <VerdictBadge verdict={gate.verdict} />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
