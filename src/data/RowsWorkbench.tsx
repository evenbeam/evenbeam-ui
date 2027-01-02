import { Pencil, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useAddAssetRows } from '../api/queries';
import type { AssetDetail, FieldRule } from '../api/types';
import { Button, Chips, ErrorState, Pager, SearchBox, StateChip, Table, Td, Th, useToast } from '../components/ui';
import { WordDiff } from '../components/WordDiff';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { AnsweredBy } from './AnsweredBy';
import { DataPath } from './DataPath';
import { Rows, type Row } from './Rows';
import { RowsDraft } from './RowsDraft';

const PAGE = 10;
/** More values than this do not fit side by side. */
const MOST_VALUES = 5;
const ALL = '';
const CHANGED = '\u0000changed';

interface RowsWorkbenchProps {
  asset: AssetDetail;
  initial: Row[];
  number: number;
  newest: number;
  rules: FieldRule[];
  canWrite: boolean;
  /** Words that the search starts with. */
  find: string;
  /** Goes up with each click on "Add a row". */
  added: number;
}

/** The rows of a dataset. A row opens for writing where it is, and the changes become a new version (canvas: Dataset). */
export function RowsWorkbench({ asset, initial, number, newest, rules, canWrite, find, added }: RowsWorkbenchProps) {
  const toast = useToast();
  const navigate = useNavigate();
  const save = useAddAssetRows();
  const [draft, setDraft] = useState(() => RowsDraft.of(initial));
  const [note, setNote] = useState('');
  const [search, setSearch] = useState(find);
  const [value, setValue] = useState(ALL);
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const known = useRef(0);
  const answer = rules.find((rule) => rule.use === 'answer' && RowValues.of(rule).length > 0);
  const found = useMemo(
    () => draft.matching(search).filter((index) => value === ALL || (value === CHANGED ? draft.touched(index) : draft.lines[index].texts[answer?.name ?? ''] === value)),
    [draft, search, value, answer],
  );
  const { changed, added: fresh, removed } = draft.changes();
  const touched = changed + fresh + removed;
  const wrong = draft.problem();
  useEffect(() => {
    if (added === known.current) return;
    known.current = added;
    // The new row is the last one: the list goes there and opens it.
    const next = draft.add();
    setDraft(next);
    setSearch('');
    setValue(ALL);
    setOffset(Math.floor((next.lines.length - 1) / PAGE) * PAGE);
    setOpen(next.lines.length - 1);
  }, [added, draft]);
  const filter = (change: () => void) => {
    change();
    setOffset(0);
    setOpen(null);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { id: asset.id, rows: draft.rows(), note, known: newest },
      {
        onSuccess: (version) => {
          toast(version.created ? t('Version {0} saved.', version.number) : t('Same rows as version {0}: no new version.', version.number), 'success');
          void navigate(DataPath.asset('dataset', asset.id, version.number));
        },
      },
    );
  };
  const next = (index: number) => {
    const at = found.indexOf(index) + 1;
    setOpen(found[at] ?? null);
    if (at < found.length) setOffset(Math.floor(at / PAGE) * PAGE);
  };
  return (
    <form onSubmit={submit}>
      <div className="flex flex-wrap items-center gap-2.5 px-[18px] py-3">
        <SearchBox label={t('Find in the rows')} value={search} onChange={(text) => filter(() => setSearch(text))} />
        {(answer || touched > 0) && (
          <Chips
            label={t('Rows that show')}
            value={value}
            onChange={(chosen) => filter(() => setValue(chosen))}
            options={[
              { value: ALL, label: t('All') },
              ...(answer ? RowValues.of(answer).map((item) => ({ value: item, label: `${item} ${draft.countOf(answer.name, item)}` })) : []),
              ...(touched > 0 ? [{ value: CHANGED, label: t('Changed {0}', touched) }] : []),
            ]}
          />
        )}
        <span className="ml-auto">
          <Pager offset={offset} limit={PAGE} total={found.length} onChange={setOffset} />
        </span>
      </div>
      <Table aria-label={t('Rows')}>
        <thead>
          <tr>
            <Th className="pl-[18px]">#</Th>
            {draft.fields.map((field) => (
              <Th key={field}>{field}</Th>
            ))}
            {canWrite && (
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            )}
          </tr>
        </thead>
        <tbody>
          {found.slice(offset, offset + PAGE).map((index) =>
            index === open ? (
              <OpenRow key={index} asset={asset} index={index} draft={draft} rules={rules} onDraft={setDraft} onNext={() => next(index)} onClose={() => setOpen(null)} />
            ) : (
              <ClosedRow key={index} index={index} draft={draft} canWrite={canWrite} onOpen={() => setOpen(index)} onDraft={setDraft} />
            ),
          )}
        </tbody>
      </Table>
      {found.length === 0 && <p className="border-t border-line px-[18px] py-4 text-sm text-ink-muted">{t('No row has these words.')}</p>}
      {touched > 0 && (
        <div className="eb-enter flex flex-wrap items-center gap-3 border-t border-line bg-raised/60 px-[18px] py-3.5">
          <StateChip tone="wait">{touched === 1 ? t('1 ROW CHANGED') : t('{0} ROWS CHANGED', touched)}</StateChip>
          <span role="status" className={cn('min-w-40 flex-1 text-[13px]', wrong ? 'text-fail' : 'text-ink-muted')}>
            {wrong ?? t('Version {0} stays as it is.', number)}
          </span>
          <input
            aria-label={t('What changed and why')}
            placeholder={t('What changed and why')}
            maxLength={2000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted focus:border-primary-400 focus:outline-none sm:w-80"
          />
          <Button
            variant="ghost"
            onClick={() => {
              setDraft(RowsDraft.of(initial));
              filter(() => setValue(ALL));
            }}
          >
            {t('Undo all')}
          </Button>
          <Button type="submit" variant="primary" busy={save.isPending} disabled={wrong !== null}>
            {t('Save as version {0}', newest + 1)}
          </Button>
          {save.error && (
            <div className="w-full">
              <ErrorState error={save.error} />
            </div>
          )}
        </div>
      )}
    </form>
  );
}

/** The few values that a field can have. */
class RowValues {
  static of(rule: FieldRule | undefined): string[] {
    const values = rule?.kind === 'choice' ? (rule.values ?? []) : rule?.kind === 'boolean' ? ['true', 'false'] : [];
    return values.length <= MOST_VALUES ? values : [];
  }
}

function ClosedRow({ index, draft, canWrite, onOpen, onDraft }: { index: number; draft: RowsDraft; canWrite: boolean; onOpen: () => void; onDraft: (draft: RowsDraft) => void }) {
  const line = draft.lines[index];
  return (
    <tr className={cn('transition-colors hover:bg-raised/30', line.removed && 'opacity-50')} onDoubleClick={canWrite && !line.removed ? onOpen : undefined}>
      <Td className="py-3 pl-[18px] text-xs text-ink-muted">{index + 1}</Td>
      {draft.fields.map((field) => (
        <Td key={field} className={cn('max-w-xl [overflow-wrap:anywhere] whitespace-pre-wrap text-ink', line.removed && 'line-through', field === 'id' ? 'font-mono text-xs whitespace-nowrap' : 'min-w-44')}>
          <RowValue text={line.texts[field]} before={line.before && draft.changedAt(index, field) ? Rows.text(line.before[field]) : null} />
        </Td>
      ))}
      {canWrite && (
        <Td className="pr-[18px] text-right whitespace-nowrap">
          {draft.touched(index) ? (
            <Button size="sm" variant="ghost" aria-label={t('Undo row {0}', index + 1)} onClick={() => onDraft(draft.restore(index))}>
              <Undo2 aria-hidden className="size-4" /> {t('Undo')}
            </Button>
          ) : (
            <>
              <Button size="sm" variant="ghost" className="px-1.5" aria-label={t('Edit row {0}', index + 1)} onClick={onOpen}>
                <Pencil aria-hidden className="size-4" />
              </Button>
              <Button size="sm" variant="ghost" className="px-1.5" aria-label={t('Remove row {0}', index + 1)} onClick={() => onDraft(draft.toggle(index))}>
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </>
          )}
        </Td>
      )}
    </tr>
  );
}

/** A value; a changed one shows its new words and what was there before. */
function RowValue({ text, before }: { text: string; before: string | null }) {
  if (before === null) return text || <span className="text-ink-muted">{t('empty')}</span>;
  if (!/\s/.test(`${text}${before}`))
    return (
      <>
        <b className="block text-strong">{text || t('empty')}</b>
        <s className="text-xs text-ink-muted">{before || t('empty')}</s>
      </>
    );
  const old = WordDiff.parts(before, text)
    .filter((part) => part.changed)
    .map((part) => part.text.trim())
    .filter(Boolean)
    .join(' … ');
  return (
    <>
      {WordDiff.parts(text, before).map((part, index) =>
        part.changed && part.text.trim() ? (
          <mark key={index} className="rounded-[3px] bg-pass-bg px-0.5 text-strong">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
      {old && <span className="block text-xs text-ink-muted">{t('before: {0}', old)}</span>}
    </>
  );
}

interface OpenRowProps {
  asset: AssetDetail;
  index: number;
  draft: RowsDraft;
  rules: FieldRule[];
  onDraft: (draft: RowsDraft) => void;
  onNext: () => void;
  onClose: () => void;
}

/** One row with a box for each field. */
function OpenRow({ asset, index, draft, rules, onDraft, onNext, onClose }: OpenRowProps) {
  const line = draft.lines[index];
  // The name of a row stays; only a new row needs one.
  const fixed = (field: string) => field === 'id' && line.before !== null;
  const first = draft.fields.find((field) => !fixed(field) && RowValues.of(rules.find((rule) => rule.name === field)).length === 0);
  return (
    <tr
      className="bg-raised/60 align-top"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
        else if (event.key === 'Enter' && !event.shiftKey && (event.target as HTMLElement).tagName === 'TEXTAREA') {
          event.preventDefault();
          onNext();
        }
      }}
    >
      <Td className="pt-4 pl-[18px] text-xs text-ink-muted">{index + 1}</Td>
      {draft.fields.map((field) => {
        const values = RowValues.of(rules.find((rule) => rule.name === field));
        const label = t('{0} of row {1}', field, index + 1);
        const text = line.texts[field];
        const write = (next: string) => onDraft(draft.write(index, field, next));
        return (
          <Td key={field} className={cn('py-3', fixed(field) && 'pt-4 font-mono text-xs')}>
            {fixed(field) ? (
              text
            ) : values.length > 0 ? (
              <Chips label={label} value={text} onChange={write} options={values.map((value) => ({ value, label: value }))} />
            ) : (
              <>
                <textarea
                  aria-label={label}
                  autoFocus={field === first}
                  rows={Math.min(8, Math.max(field === first ? 2 : 1, Math.ceil(text.length / 60)))}
                  value={text}
                  onChange={(event) => write(event.target.value)}
                  className="w-full min-w-36 rounded-lg border border-primary-500 bg-canvas px-2.5 py-2 text-[13px] text-ink focus:outline-none"
                />
                {field === first && (
                  <span className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ink-muted">
                    <AnsweredBy asset={asset} row={line.before?.id} />
                    <span className="ml-auto">{t('Enter: next row, Esc: leave')}</span>
                  </span>
                )}
              </>
            )}
          </Td>
        );
      })}
      <Td className="py-3 pr-[18px] text-right">
        <Button size="sm" variant="primary" className="min-h-9" onClick={onClose}>
          {t('Done')}
        </Button>
      </Td>
    </tr>
  );
}
