import { Check } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { cn } from '../../lib/utils';
import { Chips } from './Choice';
import { Pager, SearchBox } from './ListTools';
import { Modal } from './Modal';
import type { ListedOption, OptionList } from './OptionList';

const PAGE = 24;

interface ChooseWindowProps {
  title: string;
  list: OptionList;
  value: string;
  onChoose: (value: string) => void;
  onClose: () => void;
}

/** A long list in a window: search, groups and one card for each choice. */
export function ChooseWindow({ title, list, value, onChoose, onClose }: ChooseWindowProps) {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [offset, setOffset] = useState(0);
  const found = list.find(search, group);
  const shown = found.slice(offset, offset + PAGE);
  const { groups } = list;
  const sections = [...new Set(shown.map((option) => option.group))];
  return (
    <Modal title={title} wide onClose={onClose}>
      <div
        className="flex flex-col gap-4"
        onKeyDown={(event) => {
          // Enter in the search box takes the only result, and does not send the form below the window.
          if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
          event.preventDefault();
          if (found.length === 1) onChoose(found[0].value);
        }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox
            label={t('Search')}
            value={search}
            onChange={(text) => {
              setSearch(text);
              setOffset(0);
            }}
          />
          {groups.length > 1 && (
            <Chips
              label={t('Groups')}
              value={group}
              onChange={(next) => {
                setGroup(next);
                setOffset(0);
              }}
              options={[{ value: '', label: `${t('All')} ${list.options.length}` }, ...groups.map((name) => ({ value: name, label: `${name} ${list.options.filter((option) => option.group === name).length}` }))]}
            />
          )}
        </div>
        {sections.map((name) => (
          <section key={name} aria-label={name || title} className="flex flex-col gap-2">
            {name && <h3 className="text-xs font-semibold text-ink-muted">{name}</h3>}
            <div className="grid gap-2 sm:grid-cols-2">
              {shown
                .filter((option) => option.group === name)
                .map((option) => (
                  <ChoiceCard key={option.value} option={option} chosen={option.value === value} onChoose={() => onChoose(option.value)} />
                ))}
            </div>
          </section>
        ))}
        {found.length === 0 && <p className="py-6 text-center text-sm text-ink-muted">{t('Nothing fits this search.')}</p>}
        <Pager offset={offset} limit={PAGE} total={found.length} onChange={setOffset} />
      </div>
    </Modal>
  );
}

function ChoiceCard({ option, chosen, onChoose }: { option: ListedOption; chosen: boolean; onChoose: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onChoose}
      className={cn('flex min-h-14 items-center gap-3 rounded-xl border px-4 py-2.5 text-left transition-colors', chosen ? 'border-primary-500 bg-amber-soft/45' : 'border-line-strong hover:border-primary-400 hover:bg-well')}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold [overflow-wrap:anywhere] text-strong">{option.name}</span>
        {option.line && <span className="truncate text-xs text-ink-muted">{option.line}</span>}
      </span>
      {chosen && <Check aria-hidden className="size-4 shrink-0 text-link" />}
    </button>
  );
}
