import { useSearchParams } from 'react-router';
import { useState, type FormEvent } from 'react';
import type { PersonLimit, PersonLimits } from '../api/types';
import { Button, Card, CardHeader, ErrorState, Modal, PageHeader, Pager, Progress, SearchBox, Segmented, Spinner, Table, Td, TextField, Th, useToast } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { OperateTabs } from '../layout/AreaTabs';
import { usePersonLimits, useSetPersonLimit } from './api';
import { ModelTokens } from './ModelTokens';

const PAGE = 20;

/** The daily tokens by person or by model, for the platform admin. */
export function PersonTokensPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get('by') === 'model' ? 'model' : 'person';
  return (
    <Page>
      <PageHeader crumb={t('Operate')} title={t('Daily tokens')} />
      <OperateTabs />
      <div className="self-start">
        <Segmented
          label={t('Daily tokens')}
          options={[
            { value: 'person', label: t('By person') },
            { value: 'model', label: t('By model') },
          ]}
          value={view}
          onChange={(by) => setParams(by === 'model' ? { by } : {}, { replace: true })}
        />
      </div>
      {view === 'model' ? <ModelTokens /> : <ByPerson />}
    </Page>
  );
}

function ByPerson() {
  const limits = usePersonLimits();
  if (limits.error) return <ErrorState error={limits.error} />;
  return limits.data ? <People limits={limits.data} /> : <Spinner />;
}

function People({ limits }: { limits: PersonLimits }) {
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  // Null: nobody. "": everybody.
  const [editing, setEditing] = useState<string | null>(null);
  const everybody = limits.tokens_per_day ?? null;
  const wanted = search.trim().toLowerCase();
  const found = limits.people.filter((person) => `${person.username} ${person.display_name}`.toLowerCase().includes(wanted));
  const shown = found.slice(offset, offset + PAGE);
  const person = limits.people.find((item) => item.username === editing);
  return (
    <>
      <Card className="flex flex-wrap items-center gap-4 px-5 py-4">
        <div className="min-w-48 flex-1">
          <h2 className="text-sm font-semibold text-strong">{t('For everybody')}</h2>
          <p className="text-[13px] text-ink-muted">{everybody === null ? t('no limit') : t('{0} tokens a day for each person, in all projects together', everybody.toLocaleString())}</p>
        </div>
        <Button onClick={() => setEditing('')}>{t('Change')}</Button>
      </Card>
      <Card className="overflow-hidden">
        <CardHeader
          title={t('People')}
          note={t('Resets at 00:00 UTC.')}
          actions={
            <SearchBox
              label={t('Find a user')}
              value={search}
              onChange={(value) => {
                setSearch(value);
                setOffset(0);
              }}
            />
          }
        />
        <Table>
          <thead>
            <tr>
              <Th>{t('Username')}</Th>
              <Th>{t('Used today')}</Th>
              <Th>{t('Tokens a day')}</Th>
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {shown.map((item) => (
              <PersonRow key={item.username} person={item} everybody={everybody} onEdit={() => setEditing(item.username)} />
            ))}
          </tbody>
        </Table>
        <Pager offset={offset} limit={PAGE} total={found.length} onChange={setOffset} />
      </Card>
      {editing !== null && <EditLimit username={person?.username} value={person ? (person.own ?? null) : everybody} onDone={() => setEditing(null)} />}
    </>
  );
}

function PersonRow({ person, everybody, onEdit }: { person: PersonLimit; everybody: number | null; onEdit: () => void }) {
  const most = person.own ?? everybody;
  const share = most ? Math.min(1, person.tokens_today / most) : 0;
  return (
    <tr>
      <Td>
        <span className="font-semibold text-strong">{person.username}</span>
      </Td>
      <Td>
        <span className="tabular-nums">{person.tokens_today.toLocaleString()}</span>
        {most !== null && <Progress value={share} tone={share >= 0.9 ? 'fail' : 'amber'} label={t('Used by {0}', person.username)} />}
      </Td>
      <Td>
        {most === null ? t('no limit') : most.toLocaleString()} {person.own == null && <span className="text-xs text-ink-muted">{t('as everybody')}</span>}
      </Td>
      <Td>
        <Button size="sm" aria-label={t('Change the tokens of {0}', person.username)} onClick={onEdit}>
          {t('Change')}
        </Button>
      </Td>
    </tr>
  );
}

function EditLimit({ username, value, onDone }: { username?: string; value: number | null; onDone: () => void }) {
  const [tokens, setTokens] = useState(value?.toString() ?? '');
  const save = useSetPersonLimit();
  const toast = useToast();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { username, tokens: tokens.trim() ? Number(tokens) : null },
      {
        onSuccess: () => {
          toast(t('Limits saved.'), 'success');
          onDone();
        },
      },
    );
  };
  return (
    <Modal title={username ? t('Daily tokens of {0}', username) : t('Daily tokens of everybody')} onClose={onDone}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label={t('Tokens a day')} type="number" min={0} autoFocus value={tokens} onChange={(event) => setTokens(event.target.value)} hint={username ? t('Empty: the same as everybody.') : t('Empty: no limit.')} />
        {save.error && <ErrorState error={save.error} />}
        <div className="flex justify-end gap-3">
          <Button onClick={onDone}>{t('Cancel')}</Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            {t('Save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
