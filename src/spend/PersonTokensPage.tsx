import { Clock } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useState, type FormEvent } from 'react';
import type { PersonLimit, PersonLimits } from '../api/types';
import { Button, Card, ErrorState, InfoBox, Modal, PageHeader, Pager, Progress, SearchBox, Segmented, Spinner, StateBar, Table, Td, TextField, Th, useToast, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { usePersonLimits, useSetPersonLimit } from './api';
import { ModelTokens } from './ModelTokens';
import { WeekTokens } from './WeekTokens';

const PAGE = 20;

/** The daily tokens by person or by model, for the platform admin. */
export function PersonTokensPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const view = params.get('by') === 'model' ? 'model' : 'person';
  return (
    <Page>
      <PageHeader
        title={t('Daily tokens')}
        description={t('It starts again at 00:00 UTC.')}
        actions={
          <>
            <Segmented
              label={t('Daily tokens')}
              options={[
                { value: 'person', label: t('By person') },
                { value: 'model', label: t('By model') },
              ]}
              value={view}
              onChange={(by) => {
                setSearch('');
                setParams(by === 'model' ? { by } : {}, { replace: true });
              }}
            />
            <SearchBox label={view === 'model' ? t('Find a model') : t('Find a user')} value={search} onChange={setSearch} />
          </>
        }
      />
      {view === 'model' ? <ModelTokens search={search} /> : <ByPerson search={search} />}
    </Page>
  );
}

function ByPerson({ search }: { search: string }) {
  const limits = usePersonLimits();
  if (limits.error) return <ErrorState error={limits.error} />;
  return limits.data ? <People key={search} limits={limits.data} search={search} /> : <Spinner />;
}

function People({ limits, search }: { limits: PersonLimits; search: string }) {
  const [offset, setOffset] = useState(0);
  // Null: nobody. "": everybody.
  const [editing, setEditing] = useState<string | null>(null);
  const everybody = limits.tokens_per_day ?? null;
  const wanted = search.trim().toLowerCase();
  const found = limits.people.filter((person) => `${person.username} ${person.display_name}`.toLowerCase().includes(wanted)).sort((a, b) => b.tokens_today - a.tokens_today);
  const shown = found.slice(offset, offset + PAGE);
  const person = limits.people.find((item) => item.username === editing);
  return (
    <>
      <StateBar label={t('For everybody')} state={t('FOR EVERYBODY')} tone="none" line={everybody === null ? t('no limit') : t('{0} tokens a day for each person, in all projects together', everybody.toLocaleString())}>
        <Button size="sm" onClick={() => setEditing('')}>
          {t('Change')}
        </Button>
      </StateBar>
      <div className="grid items-start gap-3.5 xl:grid-cols-[5fr_3fr]">
      <Card className="overflow-hidden">
        <Table>
          <thead>
            <tr>
              <Th>{t('Username')}</Th>
              <Th>{t('Used today')}</Th>
              <Th>{t('Limit')}</Th>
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
      <WeekTokens days={limits.days ?? []} />
      </div>
      {editing !== null && <EditLimit username={person?.username} used={person?.tokens_today ?? 0} everybody={everybody} value={person ? (person.own ?? null) : everybody} onDone={() => setEditing(null)} />}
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
        <span className="text-ink-muted">{most === null ? t('no limit') : person.own == null ? t('{0}, as everybody', most.toLocaleString()) : most.toLocaleString()}</span>
      </Td>
      <Td>
        <Button size="sm" aria-label={t('Change the tokens of {0}', person.username)} onClick={onEdit}>
          {t('Change')}
        </Button>
      </Td>
    </tr>
  );
}

function EditLimit({ username, used, everybody, value, onDone }: { username?: string; used: number; everybody: number | null; value: number | null; onDone: () => void }) {
  const [tokens, setTokens] = useState(value?.toString() ?? '');
  const save = useSetPersonLimit();
  const most = tokens.trim() ? Number(tokens) : everybody;
  const stops = most !== null && used > 0 && used >= most;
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
    <Modal size="md" title={username ? t('Daily limit of {0}', username) : t('Daily limit of everybody')} onClose={onDone}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label={t('Tokens a day')} type="number" min={0} autoFocus value={tokens} onChange={(event) => setTokens(event.target.value)} hint={username ? t('Empty: the same as everybody.') : t('Empty: no limit.')} />
        <div className="flex flex-wrap gap-2">
          {['50000', '100000', '250000'].map((value) => (
            <Button key={value} size="sm" onClick={() => setTokens(value)}>
              {Number(value).toLocaleString()}
            </Button>
          ))}
          <Button size="sm" onClick={() => setTokens('')}>
            {username ? t('As everybody') : t('No limit')}
          </Button>
        </div>
        {username && stops && <InfoBox Icon={Clock} tone="warn">{t('{0} used {1} today. With this limit every call stops until 00:00 UTC.', username, used.toLocaleString())}</InfoBox>}
        {save.error && <ErrorState error={save.error} />}
        <WindowFoot onCancel={onDone}>
          <Button type="submit" variant="primary" busy={save.isPending}>
            {t('Save the limit')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
