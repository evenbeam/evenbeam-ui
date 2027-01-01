import { Link, useNavigate } from 'react-router';
import { useOwnSuites } from '../api/suites';
import type { OwnSuite } from '../api/types';
import { Card, CardHeader, ErrorState, StateChip, Table, Td, Th, type StateTone } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { useSelectedProject } from '../projects/ProjectContext';
import { Limits } from './Limits';

export const SUITE_STATES: Record<OwnSuite['state'], { word: string; tone: StateTone }> = {
  draft: { word: t('DRAFT'), tone: 'none' },
  proposed: { word: t('PROPOSED'), tone: 'wait' },
  published: { word: t('PUBLISHED'), tone: 'good' },
};

/** The own gates of the project (canvas: Gate catalog). */
export function OwnSuites() {
  const project = useSelectedProject();
  const own = useOwnSuites(project ?? '*');
  const navigate = useNavigate();
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Own gates')} note={t('a lead approves them')} />
      {own.error ? (
        <ErrorState error={own.error} />
      ) : own.data?.length ? (
        <Table aria-label={t('Own gates')}>
          <thead>
            <tr>
              <Th className="pl-[18px]">{t('Name')}</Th>
              <Th>{t('From')}</Th>
              <Th>{t('Limits')}</Th>
              <Th>{t('Used by')}</Th>
              <Th>{t('State')}</Th>
              <Th>{t('Written by')}</Th>
            </tr>
          </thead>
          <tbody>
            {own.data.map((item) => (
              <tr key={`${item.project}/${item.name}`} className="cursor-pointer transition-colors hover:bg-raised/40" onClick={(event) => !(event.target as HTMLElement).closest('a') && navigate(`/suites/${item.project}/${item.name}`)}>
                <Td className="py-3 pl-[18px]">
                  <Link to={`/suites/${item.project}/${item.name}`} className="font-semibold text-strong hover:underline">
                    {project ? item.name : `${item.project}/${item.name}`}
                  </Link>
                </Td>
                <Td>{item.base}</Td>
                <Td>{limitsOf(item)}</Td>
                <Td>{item.used_by.join(', ') || '–'}</Td>
                <Td>
                  <StateChip tone={SUITE_STATES[item.state].tone}>{SUITE_STATES[item.state].word}</StateChip>
                </Td>
                <Td className="text-ink-muted">
                  {item.changed_by ?? t('a removed user')}, {formatAgo(item.changed_at)}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="border-t border-line px-[18px] py-4 text-[13px] text-ink-muted">{t('No own gate yet.')}</p>
      )}
    </Card>
  );
}

/** "Accuracy 75%, Valid JSON 95%": only what differs from the gate it comes from. */
function limitsOf(own: OwnSuite): string {
  const changed = Limits.of(own.draft, own.base_suite).filter((limit) => limit.word !== '');
  return changed.length ? changed.map((limit) => `${limit.name} ${limit.value === undefined ? t('taken out') : Limits.words(limit.id, limit.value)}`).join(', ') : t('the same');
}
