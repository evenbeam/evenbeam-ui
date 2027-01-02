import { Check, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ModelOptions } from '../agent/ModelPlace';
import { useModels, useProjects } from '../api/queries';
import { useCheckServices, useMoveOwnSuite, useOwnSuite, useRemoveOwnSuite, useSaveOwnSuite, useSuiteTrial } from '../api/suites';
import type { OwnSuite, Suite } from '../api/types';
import { useAccess } from '../auth/session';
import {
  Button,
  Card,
  CardHeader,
  ErrorState,
  Facts,
  Menu,
  Modal,
  Mono,
  PageHeader,
  SelectField,
  Spinner,
  StateBar,
  StateChip,
  StepForm,
  Table,
  Td,
  TextAreaField,
  Th,
  useToast,
  VerdictBadge,
  WindowFoot,
  type FormStep,
  type StateTone,
} from '../components/ui';
import { LimitSlider } from '../gates/LimitSlider';
import { Limits, type Limit, type LimitWord } from '../gates/Limits';
import { TrialReason } from '../gates/TrialReason';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { NotesCard } from '../notes/NotesCard';

const STATES: Record<OwnSuite['state'], { word: string; tone: StateTone }> = {
  draft: { word: t('DRAFT'), tone: 'none' },
  proposed: { word: t('PROPOSED'), tone: 'wait' },
  published: { word: t('IN USE'), tone: 'good' },
};
const WORDS: Record<LimitWord, { text: string; ink: string }> = {
  '': { text: '', ink: '' },
  new: { text: t('new'), ink: 'text-pass' },
  stricter: { text: t('stricter'), ink: 'text-pass' },
  looser: { text: t('looser'), ink: 'text-fail' },
  removed: { text: t('taken out'), ink: 'text-fail' },
};

/** An own gate of a project: a form in four steps, then a page to read (canvas: Own gate). */
export function OwnSuitePage() {
  const { project = '', name = '' } = useParams();
  const own = useOwnSuite(project, name);
  return <Page>{own.data ? <OwnSuiteView key={`${project}/${name}`} own={own.data} /> : own.error ? <ErrorState error={own.error} /> : <Spinner />}</Page>;
}

function OwnSuiteView({ own }: { own: OwnSuite }) {
  const access = useAccess();
  const team = useProjects().data?.find((item) => item.slug === own.project)?.team ?? null;
  const canWrite = access?.canIn('version.create', team, own.project) ?? false;
  const canPublish = access?.canIn('agent.update', team, own.project) ?? false;
  const move = useMoveOwnSuite(own.project, own.name);
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const writes = canWrite && (own.state === 'draft' || editing);
  const failed = { onError: (error: Error) => toast(error.message, 'error') };
  const published = () => toast(own.used_by.length > 0 ? t('In use now. The next gate asks it.') : t('Ready. Choose it in the settings of an agent.'), 'success');
  return (
    <>
      <PageHeader
        crumb={
          <>
            <Link to="/suites" className="hover:text-ink">
              {t('Catalog')}
            </Link>{' '}
            / <span className="text-ink">{own.name}</span>
          </>
        }
        title={own.name}
        actions={canPublish && own.used_by.length === 0 && <Menu label={t('More')} items={[{ label: t('Delete this gate'), Icon: Trash2, onSelect: () => setDeleting(true), danger: true }]} />}
      />
      {writes ? (
        <GateForm own={own} canPublish={canPublish} onDone={() => setEditing(false)} onCancel={own.state === 'draft' ? undefined : () => setEditing(false)} />
      ) : (
        <>
          <StateBar
            label={t('State')}
            state={own.state === 'proposed' && canPublish ? t('WAITS FOR YOU') : STATES[own.state].word}
            tone={STATES[own.state].tone}
            line={
              own.state === 'draft'
                ? t('{0} works on it. No agent uses the draft.', own.changed_by ?? t('a removed user'))
                : own.state === 'proposed'
                  ? canPublish
                    ? t('from {0}', own.changed_by ?? t('a removed user'))
                    : t('waits for a lead')
                  : own.used_by.length > 0
                    ? t('{0} uses it', own.used_by.join(', '))
                    : t('No agent uses it yet. Choose it in the settings of an agent.')
            }
          >
            {canWrite && (
              <Button onClick={() => setEditing(true)}>
                <Pencil aria-hidden className="size-3.5" /> {own.state === 'published' ? t('Make a new version') : t('Change')}
              </Button>
            )}
            {own.state === 'proposed' && canPublish && (
              <>
                <Button onClick={() => setAsking(true)}>{t('Ask for a change')}</Button>
                <Button variant="primary" busy={move.isPending} onClick={() => move.mutate({ to: 'publish' }, { ...failed, onSuccess: published })}>
                  <Check aria-hidden className="size-4" /> {t('Approve')}
                </Button>
              </>
            )}
          </StateBar>
          <div className="grid items-start gap-3.5 lg:grid-cols-[3fr_2fr]">
            <div className="flex min-w-0 flex-col gap-3.5">
              <LimitList own={own} />
              <NotesCard project={own.project} team={team} kind="suite" target={own.name} title={t('Comments')} />
            </div>
            <div className="flex min-w-0 flex-col gap-3.5">
              {own.state !== 'published' && (
                <Card className="overflow-hidden">
                  <CardHeader title={t('On the last 5 versions')} />
                  <Trial own={own} />
                </Card>
              )}
              <VersionsCard own={own} />
            </div>
          </div>
        </>
      )}
      {asking && <AskChange own={own} onClose={() => setAsking(false)} />}
      {deleting && <DeleteGate own={own} onClose={() => setDeleting(false)} />}
    </>
  );
}

interface GateFormProps {
  own: OwnSuite;
  canPublish: boolean;
  onDone: () => void;
  onCancel?: () => void;
}

/** Start, limits, a try on old gates, and the way to the lead. */
function GateForm({ own, canPublish, onDone, onCancel }: GateFormProps) {
  const save = useSaveOwnSuite(own.project);
  const move = useMoveOwnSuite(own.project, own.name);
  const toast = useToast();
  const [draft, setDraft] = useState<Suite>(own.draft);
  const [at, setAt] = useState(1);
  useEffect(() => setDraft(own.draft), [own.draft]);
  const limits = Limits.of(draft, own.base_suite);
  const base = own.base.split('@')[0];
  const rows = Limits.rows(limits);
  const dirty = JSON.stringify(draft) !== JSON.stringify(own.draft);
  const store = (then: () => void) => (dirty || own.state !== 'draft' ? save.mutate({ name: own.name, base: own.base, suite: draft }, { onSuccess: then }) : then());
  const finish = () =>
    move.mutate(
      { to: canPublish ? 'publish' : 'propose' },
      {
        onSuccess: () => {
          toast(canPublish ? (own.used_by.length > 0 ? t('In use now. The next gate asks it.') : t('Ready. Choose it in the settings of an agent.')) : t('A lead sees it in the inbox and decides.'), 'success');
          onDone();
        },
      },
    );
  const turnOff = (limit: Limit) => setDraft(Limits.with(draft, limit.id, undefined));
  const putBack = (limit: Limit) => setDraft(limit.id === 'judge' || limit.id === 'service' ? { ...draft, [limit.id]: own.base_suite?.[limit.id] } : Limits.with(draft, limit.id, limit.before));
  const steps: FormStep[] = [
    {
      title: t('Start'),
      why: t('It starts from {0}. Choose what it checks.', own.base),
      ready: limits.some((limit) => limit.value !== undefined),
      content: (
        <>
          <ul aria-label={t('Checks')} className="flex flex-col gap-2">
            {limits.map((limit) => {
              const on = limit.value !== undefined;
              return (
                <li key={limit.id}>
                  <label className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3', on ? 'border-primary-500' : 'border-line-strong')}>
                    <input type="checkbox" checked={on} onChange={() => (on ? turnOff(limit) : putBack(limit))} className="size-4 accent-primary-500" />
                    <span className="flex-1 text-sm font-semibold text-strong">{limit.name}</span>
                    {limit.before !== undefined && <span className="text-xs text-ink-muted">{t('{0} in {1}', Limits.words(limit.id, limit.before), base)}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
          <AddChecks project={own.project} draft={draft} onChange={setDraft} />
        </>
      ),
    },
    {
      title: t('Limits'),
      why: t('How strict is it?'),
      ready: true,
      content: (
        <>
          <div className="flex flex-col">
            {limits
              .filter((limit) => limit.value !== undefined)
              .map((limit) => (
                <LimitSlider key={limit.id} limit={limit} base={base} onChange={(value) => setDraft(Limits.with(draft, limit.id, value))} />
              ))}
          </div>
          <p role="status" className="rounded-[10px] border border-line bg-canvas px-3.5 py-3 text-[13px] text-ink-soft">
            {t('This gate needs {0} questions. With fewer it does not decide.', rows)}
          </p>
        </>
      ),
    },
    {
      title: t('Try'),
      why: t('The answers of the last gates, read again with these limits. No model runs.'),
      ready: true,
      content: (
        <div className="-mx-6">
          <Trial own={own} />
        </div>
      ),
    },
    {
      title: canPublish ? t('Use it') : t('Propose'),
      why: canPublish ? t('You can approve it yourself.') : t('A lead approves it. Until then no agent uses it.'),
      ready: true,
      content: (
        <Facts
          facts={limits.map((limit) => ({
            name: limit.name,
            value: limit.value === undefined ? t('taken out') : Limits.words(limit.id, limit.value),
            end: limit.word && <span className={cn('text-xs font-semibold', WORDS[limit.word].ink)}>{WORDS[limit.word].text}</span>,
          }))}
        />
      ),
    },
  ];
  return (
    <StepForm
      label={own.name}
      steps={steps}
      at={at}
      onStep={setAt}
      // The try reads the saved draft.
      onNext={(from) => (from === 1 ? store(() => setAt(2)) : setAt(from + 1))}
      onCancel={onCancel}
      finish={canPublish ? t('Approve and use') : t('Propose to a lead')}
      onFinish={() => store(finish)}
      busy={save.isPending || move.isPending}
      error={save.error ?? move.error}
    />
  );
}

function LimitList({ own }: { own: OwnSuite }) {
  const limits = Limits.of(own.draft, own.base_suite);
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Checks')} note={t('from {0}', own.base)} />
      <ul aria-label={t('Checks')}>
        {limits.map((limit) => (
          <li key={limit.id} className="flex min-h-[48px] flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-[18px] py-2 text-[13px]">
            <span className={cn('min-w-36 flex-1 font-semibold', limit.value === undefined ? 'text-ink-muted line-through' : 'text-strong')}>{limit.name}</span>
            {limit.word && <span className={cn('text-xs font-semibold', WORDS[limit.word].ink)}>{WORDS[limit.word].text}</span>}
            {limit.before !== undefined && limit.word !== '' && <span className="text-xs text-ink-muted">{t('was {0}', Limits.words(limit.id, limit.before))}</span>}
            <span className="min-w-16 text-right text-ink">{limit.value === undefined ? '–' : Limits.words(limit.id, limit.value)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** What the last gates would say with the draft. */
function Trial({ own }: { own: OwnSuite }) {
  const trial = useSuiteTrial(own.project, own.name, own.changed_at);
  return trial.error ? (
    <ErrorState error={trial.error} />
  ) : trial.isPending ? (
    <Spinner />
  ) : trial.data.length === 0 ? (
    <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">{t('No agent of the project ran this gate yet.')}</p>
  ) : (
    <Table>
      <thead>
        <tr>
          <Th>{t('Version')}</Th>
          <Th>{t('Now')}</Th>
          <Th>{t('With the draft')}</Th>
        </tr>
      </thead>
      <tbody>
        {trial.data.map((row) => (
          <tr key={row.version} className={cn('align-top', row.before !== row.after && 'bg-amber-soft/45')}>
            <Td>
              <Link to={`/gates/${row.gate_id}`} className="font-semibold text-strong hover:underline">
                {row.version}
              </Link>
            </Td>
            <Td>
              <VerdictBadge verdict={row.before} />
            </Td>
            <Td>
              {row.after === 'UNKNOWN' ? <StateChip tone="none">{t('NEEDS A GATE')}</StateChip> : <VerdictBadge verdict={row.after} />}
              {row.why && <span className="mt-1 block text-xs text-ink-muted">{TrialReason.say(row.why)}</span>}
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function VersionsCard({ own }: { own: OwnSuite }) {
  return (
    <Card>
      <CardHeader title={t('Versions')} />
      {own.versions.length > 0 ? (
        <ul className="text-[13px]">
          {[...own.versions].reverse().map((version) => (
            <li key={version.number} className="flex min-h-10 items-center justify-between gap-3 border-t border-line px-[18px] py-1.5">
              <Mono className="text-strong">{`${own.name}@${version.number}`}</Mono>
              <span className="text-xs text-ink-muted">{version.published_by ?? t('a removed user')}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">{t('No version yet.')}</p>
      )}
    </Card>
  );
}

function AskChange({ own, onClose }: { own: OwnSuite; onClose: () => void }) {
  const move = useMoveOwnSuite(own.project, own.name);
  const [reason, setReason] = useState('');
  return (
    <Modal size="md" title={t('Ask for a change')} note={t('{0} sees it in the inbox.', own.changed_by ?? t('The author'))} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <TextAreaField label={t('What must change?')} rows={3} autoFocus maxLength={5000} value={reason} onChange={(event) => setReason(event.target.value)} className="font-sans text-sm" />
        {move.error && <ErrorState error={move.error} />}
        <WindowFoot onCancel={onClose}>
          <Button variant="primary" busy={move.isPending} disabled={!reason.trim()} onClick={() => move.mutate({ to: 'return', reason: reason.trim() }, { onSuccess: onClose })}>
            {t('Send back')}
          </Button>
        </WindowFoot>
      </div>
    </Modal>
  );
}

function DeleteGate({ own, onClose }: { own: OwnSuite; onClose: () => void }) {
  const remove = useRemoveOwnSuite(own.project);
  const navigate = useNavigate();
  return (
    <Modal size="md" title={t('Delete {0}?', own.name)} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-soft">{t('Its versions go away too. The results of old gates stay.')}</p>
        {remove.error && <ErrorState error={remove.error} />}
        <WindowFoot onCancel={onClose}>
          <Button variant="danger" busy={remove.isPending} onClick={() => remove.mutate(own.name, { onSuccess: () => navigate('/suites') })}>
            {t('Delete {0}', own.name)}
          </Button>
        </WindowFoot>
      </div>
    </Modal>
  );
}

/** A judge or an own service as one more check. */
function AddChecks({ project, draft, onChange }: { project: string; draft: Suite; onChange: (draft: Suite) => void }) {
  const list = useModels(project).data;
  const models = list?.models ?? [];
  const services = useCheckServices(project).data ?? [];
  return (
    <section aria-label={t('Checks of free text')} className="flex flex-col gap-4 border-t border-line pt-4">
      <h3 className="text-sm font-semibold text-strong">{t('Checks of free text')}</h3>
      <div className="grid gap-4">
        <SelectField
          label={t('Judge model')}
          value={draft.judge?.model ?? ''}
          onChange={(event) =>
            onChange({
              ...draft,
              judge: event.target.value
                ? {
                    model: event.target.value,
                    question: draft.judge?.question || t('Is the answer correct and does it name the reason? Answer yes or no.'),
                    min_ci_lower: draft.judge?.min_ci_lower ?? 0.7,
                  }
                : null,
            })
          }
        >
          <option value="">{t('none')}</option>
          <ModelOptions names={[...new Set([...models, ...(draft.judge ? [draft.judge.model] : [])])]} details={list?.details} />
        </SelectField>
        {draft.judge && (
          <TextAreaField
            label={t('Question to the judge')}
            rows={2}
            maxLength={2000}
            value={draft.judge.question}
            className="min-h-16 font-sans text-sm"
            onChange={(event) => onChange({ ...draft, judge: { ...draft.judge!, question: event.target.value } })}
          />
        )}
        <SelectField
          label={t('Own service')}
          value={draft.service?.name ?? ''}
          hint={services.length === 0 ? t('Add a service in the settings of an agent first.') : undefined}
          onChange={(event) => onChange({ ...draft, service: event.target.value ? { name: event.target.value, min_ci_lower: draft.service?.min_ci_lower ?? 0.7 } : null })}
        >
          <option value="">{t('none')}</option>
          {services.map((service) => (
            <option key={service.name}>{service.name}</option>
          ))}
        </SelectField>
      </div>
    </section>
  );
}
