import { Search } from 'lucide-react';
import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { useAssets, useFleet, useProjects, usePrompts, useRecentGates } from '../api/queries';
import { useAccess } from '../auth/session';
import { Modal } from '../components/ui';
import { AgentRelease } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { PANEL_ROW, PanelText, PanelTitle } from '../layout/BarPanel';
import { useNavGroups } from '../layout/MainNav';
import { cn } from '../lib/utils';
import { SearchList, type SearchItem } from './SearchList';

const GATES = 50;

/** One box for every agent, dataset, prompt, gate and page, and for the work of each day (canvas: Search). */
export function SearchWindow({ onClose }: { onClose: () => void }) {
  const list = useSearchList();
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const navigate = useNavigate();
  const id = useId();
  const found = list.find(text);
  const chosen = Math.min(at, found.length - 1);

  const open = (item: SearchItem) => {
    onClose();
    void navigate(item.to);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (found.length) setAt((chosen + (event.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length);
    }
    if (event.key === 'Enter' && found[chosen]) open(found[chosen]);
  };

  return (
    <Modal title={t('Search')} onClose={onClose} size="md">
      <label className="relative block border-b border-line pb-3">
        <Search aria-hidden className="absolute top-2.5 left-0.5 size-[18px] text-ink-muted" />
        <input
          value={text}
          role="combobox"
          aria-expanded
          aria-controls={id}
          aria-activedescendant={found[chosen] ? `${id}-${chosen}` : undefined}
          aria-label={t('Search everything')}
          placeholder={t('An agent, a dataset, a prompt, a gate or a page')}
          onChange={(event) => {
            setText(event.target.value);
            setAt(0);
          }}
          onKeyDown={onKey}
          className="h-9 w-full bg-transparent pl-8 text-base text-strong outline-none placeholder:text-ink-muted/70"
        />
      </label>
      <div id={id} role="listbox" aria-label={t('Results')} className="max-h-[55vh] min-h-48 overflow-y-auto pt-2">
        {found.map((item, index) => (
          <div key={item.key}>
            {item.part !== found[index - 1]?.part && <PanelTitle>{item.part === 'go' ? t('Go to') : t('Do')}</PanelTitle>}
            <button
              type="button"
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === chosen}
              tabIndex={-1}
              ref={(element) => {
                if (index === chosen) element?.scrollIntoView?.({ block: 'nearest' });
              }}
              onMouseMove={() => index !== chosen && setAt(index)}
              onClick={() => open(item)}
              className={cn(PANEL_ROW, item.note ? 'min-h-12' : 'min-h-[38px]', index === chosen && 'bg-raised')}
            >
              <PanelText icon={item.icon} name={item.name} note={item.note} end={item.kind} />
            </button>
          </div>
        ))}
        {found.length === 0 && <p className="px-2.5 py-3 text-sm text-ink-muted">{t('Nothing has this name.')}</p>}
      </div>
    </Modal>
  );
}

function useSearchList(): SearchList {
  const access = useAccess();
  const fleet = useFleet().data;
  const datasets = useAssets('dataset').data;
  const documents = useAssets('corpus').data;
  const prompts = usePrompts().data;
  const gates = useRecentGates(GATES).data;
  const projects = useProjects().data;
  const pages = useNavGroups();
  return useMemo(
    () =>
      new SearchList({
        agents: AgentRelease.fromFleet(fleet ?? []),
        datasets: datasets ?? [],
        documents: documents ?? [],
        prompts: prompts ?? [],
        gates: gates ?? [],
        pages,
        can: (permission, project) => access?.canIn(permission, projects?.find((item) => item.slug === project)?.team ?? null, project) ?? false,
      }),
    [access, fleet, datasets, documents, prompts, gates, projects, pages],
  );
}
