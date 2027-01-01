import { useSavedWorkflow } from '../api/queries';
import { Select } from '../components/ui';
import { t } from '../i18n';

/** The saved workflow version on the canvas. */
export interface SavedRef {
  id: number;
  name: string;
  number: number;
  /** Database id of the version, sent with a run. */
  versionId: number;
  /** The newest version when the canvas got it. */
  latest?: number;
}

/** The versions of the open workflow, and a link to its runs. */
export function VersionSwitch({ saved, onOpen }: { saved: SavedRef; onOpen: (id: number, number: number) => void }) {
  const detail = useSavedWorkflow(saved.id);
  return (
      <Select
        label={t('Workflow version')}
        aria-label={t('Workflow version')}
        value={saved.number}
        onChange={(event) => onOpen(saved.id, Number(event.target.value))}
        className="h-7 max-w-44 rounded-md border border-line bg-transparent px-1.5 text-[13px] text-ink-muted hover:border-line-strong hover:text-ink"
      >
        {(detail.data?.history ?? [{ number: saved.number, note: '' }]).map((version) => (
          <option key={version.number} value={version.number}>
            v{version.number}
            {version.note ? ` · ${version.note}` : ''}
          </option>
        ))}
      </Select>
  );
}
