import type { GateRun } from '../../api/types';
import { t } from '../../i18n';
import { cn } from '../../lib/utils';
import { StateChip, VerdictBadge } from '../ui';

/** The verdict of a gate. A gate on sample questions, from before v1.1, has none about its agent. */
export function GateVerdict({ gate, className }: { gate: GateRun; className?: string }) {
  if (gate.own_data !== false) return <VerdictBadge verdict={gate.verdict} className={className} />;
  return (
    <span className={cn('inline-flex', className)}>
      <StateChip tone="none">{t('SAMPLE DATA')}</StateChip>
    </span>
  );
}
