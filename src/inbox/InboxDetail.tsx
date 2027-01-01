import { Check, Clock, Minus, RotateCcw, RotateCw, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { specParts } from '../agent/SpecDiff';
import { StageWindow } from '../agent/StageWindow';
import { VersionResults } from '../agent/VersionResults';
import { useAgent, useAgentGates, useStartGate, useVersions } from '../api/queries';
import type { FleetEntry, Stage } from '../api/types';
import { useAccess } from '../auth/session';
import { DiffLines } from '../components/release';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, StateChip, type StateTone, useToast } from '../components/ui';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import { GateLines } from '../gates/AgentGateRow';
import { t } from '../i18n';
import { formatSeconds, suiteName } from '../lib/format';
import { cn } from '../lib/utils';
import { SpendButton } from '../spend/SpendButton';
import type { InboxItem } from './Inbox';

export const INBOX_TONES: Record<InboxItem['kind'], StateTone> = { system: 'bad', fails: 'bad', rejected: 'bad', approve: 'wait', unchecked: 'late', question: 'wait', proposal: 'wait', address: 'wait' };
const LAST = 3;

const ICONS = { bad: X, wait: Clock, late: Minus } as const;

/** The state of an item as a small picture; the word is for a screen reader. */
export function InboxIcon({ item }: { item: InboxItem }) {
  const tone = INBOX_TONES[item.kind] as keyof typeof ICONS;
  const Icon = ICONS[tone];
  return (
    <span title={item.state} className="shrink-0">
      <Icon aria-hidden className={cn('size-4', { bad: 'text-fail-bar', wait: 'text-link', late: 'text-ink-muted' }[tone])} />
      <span className="sr-only">{item.state}</span>
    </span>
  );
}

/** One item without a version: what it is and where to go. */
export function InboxThing({ item }: { item: InboxItem }) {
  return (
    <Card className="eb-enter">
      <div className="flex flex-wrap items-center gap-3 px-[18px] py-4">
        <StateChip tone={INBOX_TONES[item.kind]}>{item.state}</StateChip>
        <h2 className="min-w-0 flex-1 text-base font-semibold text-strong">{item.title}</h2>
        <Link to={item.to} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.primary)}>
          {item.action}
        </Link>
      </div>
      <p className="border-t border-line px-[18px] py-4 text-sm text-ink-soft">{item.detail}</p>
    </Card>
  );
}

/** The decision about a version on one card: the evidence, the change and the buttons (canvas: Inbox). */
export function InboxVersion({ item, version }: { item: InboxItem; version: FleetEntry }) {
  const agent = useAgent(version.project, version.agent).data;
  const versions = useVersions(version.project, version.agent).data;
  const gates = useAgentGates(version.project, version.agent).data;
  const access = useAccess();
  const [move, setMove] = useState<Stage | null>(null);
  const own = versions?.find((other) => other.number === version.number);
  const production = versions?.find((other) => other.stage === 'production');
  const results = new VersionResults(versions ?? [], gates ?? []);
  const rate = results.rate(version.number);
  const before = production && production.number !== version.number ? production : undefined;
  const beforeRate = before && results.rate(before.number);
  const points = rate && beforeRate ? Math.round((rate.rate.proportion - beforeRate.rate.proportion) * 100) : null;
  const p95 = results.p95(version.number);
  const changes = version.gate?.changes?.map((change) => ({ name: change.field, before: change.before ?? '–', after: change.after ?? '–' })) ?? [];
  const compared = item.kind === 'approve' && own && before;
  const parts = compared
    ? specParts()
        .map(([name, read]) => ({ name, before: read(before.spec), after: read(own.spec) }))
        .filter((part) => part.before !== part.after)
    : changes;
  const mine = (gates ?? []).filter((gate) => VersionResults.numberOf(gate) === version.number).slice(0, LAST);
  const decides = item.kind === 'approve' && access?.canIn('version.promote', version.team, version.project);
  return (
    <Card className="eb-enter min-w-0 overflow-hidden" aria-label={`${version.agent} v${version.number}`}>
      <div className="flex flex-wrap items-center gap-2.5 px-[18px] py-4">
        <StateChip tone={INBOX_TONES[item.kind]}>{item.state}</StateChip>
        <h2 className="min-w-0 flex-1 text-base font-semibold text-strong">
          <Link to={`/agents/${version.project}/${version.agent}?v=${version.number}`} className="hover:underline">
            {version.agent} v{version.number}
          </Link>
        </h2>
        <Actions item={item} version={version} />
        {decides && own && agent ? (
          <>
            <Button size="sm" onClick={() => setMove('dev')}>
              {t('Send back')}
            </Button>
            <Button size="sm" variant="primary" onClick={() => setMove('production')}>
              <Check aria-hidden className="size-4" /> {t('Promote to production')}
            </Button>
          </>
        ) : (
          <Link to={item.to} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.primary)}>
            {item.action}
          </Link>
        )}
      </div>
      <div className="flex flex-wrap gap-x-7 gap-y-4 border-t border-line px-[18px] py-4">
        <div className="flex min-w-[260px] flex-[2] flex-col gap-2">
          <span className="text-xs text-ink-muted">{rate?.label ?? t('Accuracy')}</span>
          <Accuracy rate={rate} start={AccuracyScale.start([rate])} />
        </div>
        {before && points !== null && (
          <Figure name={t('Against v{0}', before.number)} tone={points < 0 ? 'text-fail' : points > 0 ? 'text-pass' : undefined}>
            {t('{0} points', points > 0 ? `+${points}` : points)}
          </Figure>
        )}
        {p95 !== undefined && <Figure name={t('p95')}>{formatSeconds(p95)}</Figure>}
      </div>
      {parts.length > 0 && (
        <section aria-label={t('What changed')} className="border-t border-line">
          <CardHeader title={t('What changed')} note={compared ? t('v{0} against live v{1}', own.number, before.number) : t('Compared with the last gate of this version.')} />
          <DiffLines parts={parts} />
        </section>
      )}
      <section aria-label={t('Last gates')} className="border-t border-line">
        <CardHeader title={t('Last gates')} />
        {mine.length > 0 ? (
          <div className="px-[18px]">
            <GateLines gates={mine} />
          </div>
        ) : (
          <p className="px-[18px] pb-4 text-[13px] text-ink-muted">{t('No gate ran on this version.')}</p>
        )}
      </section>
      {agent && (
        <p className="flex flex-wrap gap-x-7 gap-y-1 border-t border-line px-[18px] py-3 text-[13px]">
          <span>
            <span className="text-ink-muted">{t('Owner')}</span> {agent.owner ?? t('none')}
          </span>
          <span>
            <span className="text-ink-muted">{t('On call')}</span> {agent.on_call || t('none')}
          </span>
        </p>
      )}
      {move && own && agent && <StageWindow agent={agent} version={own} production={production} results={results} to={move} onClose={() => setMove(null)} />}
    </Card>
  );
}

function Figure({ name, tone = 'text-strong', children }: { name: string; tone?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-[110px] flex-1 flex-col gap-1.5">
      <span className="text-xs text-ink-muted">{name}</span>
      <span className={cn('text-xl font-semibold tabular-nums', tone)}>{children}</span>
    </div>
  );
}

/** Run the gate again, or go back to the version that was live before. */
function Actions({ item, version }: { item: InboxItem; version: FleetEntry }) {
  const access = useAccess();
  const versions = useVersions(version.project, version.agent);
  const start = useStartGate();
  const navigate = useNavigate();
  const toast = useToast();
  const { gate } = version;
  const earlier = item.kind === 'approve' || item.kind === 'rejected' ? undefined : versions.data?.filter((other) => other.stage === 'retired' && other.can_roll_back).sort((a, b) => b.number - a.number)[0];
  const rerun = () =>
    start.mutate(
      { project: version.project, agent: version.agent, number: version.number, suite: suiteName(gate!.suite), force: true },
      { onSuccess: (next) => navigate(`/gates/${next.id}`), onError: (error) => toast(error.message, 'error') },
    );
  return (
    <>
      {gate && item.kind !== 'approve' && access?.canIn('gate.run', version.team, version.project) && (
        <SpendButton
          size="sm"
          project={version.project}
          work={() => ({ gate: { agent: version.agent, version: version.number, suite: suiteName(gate.suite) } })}
          title={t('Run gate')}
          onSpend={rerun}
          busy={start.isPending}
        >
          <RotateCw aria-hidden className="size-4" /> {t('Run again')}
        </SpendButton>
      )}
      {earlier && access?.canIn('version.promote', version.team, version.project) && (
        <Link to={`/agents/${version.project}/${version.agent}?v=${earlier.number}&move=production`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary)}>
          <RotateCcw aria-hidden className="size-4" /> {t('Roll back to v{0}', earlier.number)}
        </Link>
      )}
    </>
  );
}
