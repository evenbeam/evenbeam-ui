import { Plus, Undo2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useAddAssetRows } from '../api/queries';
import type { AssetDetail } from '../api/types';
import { Button, Card, ErrorState, Pager, SearchBox, Table, Td, TextField, Th, useToast } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { DataPath } from './DataPath';
import { RowsDraft } from './RowsDraft';

const PAGE = 15;

/** The rows as a table to write in, a box for each field. */
export function RowsEditor({ asset, initial, newest }: { asset: AssetDetail; initial: Record<string, unknown>[]; newest: number }) {
  const toast = useToast();
  const navigate = useNavigate();
  const save = useAddAssetRows();
  const [draft, setDraft] = useState(() => RowsDraft.of(initial));
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const found = useMemo(() => draft.matching(search), [draft, search]);
  const { changed, added, removed } = draft.changes();
  const touched = changed + added + removed > 0;
  const wrong = draft.problem();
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
  const add = () => {
    const next = draft.add();
    setDraft(next);
    setSearch('');
    setOffset(Math.floor((next.lines.length - 1) / PAGE) * PAGE);
  };
  return (
    <form onSubmit={submit}>
      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox
            label={t('Find in the rows')}
            value={search}
            onChange={(value) => {
              setSearch(value);
              setOffset(0);
            }}
          />
          <span className="flex-1" />
          <Button onClick={add}>
            <Plus aria-hidden className="size-4" /> {t('Add a row')}
          </Button>
        </div>
        <Table aria-label={t('Edit rows')}>
          <thead>
            <tr>
              <Th>#</Th>
              {draft.fields.map((field) => (
                <Th key={field}>{field}</Th>
              ))}
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {found.slice(offset, offset + PAGE).map((index) => {
              const line = draft.lines[index];
              return (
                <tr key={index} className={cn('align-top', line.removed && 'opacity-50')}>
                  <Td className="pt-4 font-mono text-xs text-ink-muted">{index + 1}</Td>
                  {draft.fields.map((field) => (
                    <Td key={field}>
                      <textarea
                        aria-label={t('{0} of row {1}', field, index + 1)}
                        rows={Math.min(6, Math.max(1, Math.ceil(line.texts[field].length / 60)))}
                        disabled={line.removed}
                        value={line.texts[field]}
                        onChange={(event) => setDraft(draft.write(index, field, event.target.value))}
                        className={cn('w-full min-w-32 rounded-lg border bg-canvas px-3 py-2 text-sm text-ink focus:border-primary-400 focus:outline-none', draft.changedAt(index, field) ? 'border-primary-500' : 'border-line-strong')}
                      />
                    </Td>
                  ))}
                  <Td className="text-right">
                    <Button size="sm" variant="ghost" aria-label={line.removed ? t('Keep row {0}', index + 1) : t('Remove row {0}', index + 1)} onClick={() => setDraft(draft.toggle(index))}>
                      {line.removed ? t('Keep') : t('Remove')}
                    </Button>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <Pager offset={offset} limit={PAGE} total={found.length} onChange={setOffset} />
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <p role="status" className={cn('text-sm', wrong ? 'text-fail' : 'text-ink-soft')}>
            {wrong ?? (touched ? t('{0} changed, {1} added, {2} removed.', changed, added, removed) : t('Nothing is changed yet.'))}
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1">
              <TextField label={t('What changed and why')} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />
            </div>
            <Button variant="ghost" disabled={!touched} onClick={() => setDraft(RowsDraft.of(initial))}>
              <Undo2 aria-hidden className="size-4" /> {t('Discard')}
            </Button>
            <Button type="submit" variant="primary" busy={save.isPending} disabled={!touched || wrong !== null}>
              {t('Save version {0}', newest + 1)}
            </Button>
          </div>
          {save.error && <ErrorState error={save.error} />}
        </div>
      </Card>
    </form>
  );
}
