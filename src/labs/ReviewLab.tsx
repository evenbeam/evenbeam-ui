import { useMutation } from '@tanstack/react-query';
import { Check, Pencil, Play, TriangleAlert, X } from 'lucide-react';
import { useState } from 'react';
import { ModelName } from '../agent/ModelPlace';
import { Button, Card, CardHeader, EmptyState, ErrorState, InfoBox, LongWait, TextAreaField } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { useWriteProject } from '../projects/ProjectContext';
import { CostNote } from '../spend/CostNote';
import { LABS } from './labApi';
import { LabShell, LabSides, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import type { ReviewFinding, ReviewResult } from './types';

const lab = LABS.review;

export const REVIEW_LAB: LabInfo = {
  title: t('Code review lab'),
  description: t('Does it find the unsafe lines?'),
  node: 'code_review',
  standalone: 'review',
  api: lab,
};

const TONES = { high: 'text-fail-bar', medium: 'text-link', low: 'text-ink-muted' } as const;
const AREAS = { security: t('the security tool'), style: t('the style tool'), performance: t('the speed tool') } as const;

export function ReviewLab() {
  const [code, setCode] = useState('');
  const [model, setModel] = useState('');
  const [editing, setEditing] = useState(true);
  const project = useWriteProject();
  const review = useMutation({
    mutationFn: () => lab.post<ReviewResult>('/review', { code_snippet: code, model: model || null }),
    onSuccess: () => setEditing(false),
  });
  const found = review.data?.findings ?? [];
  const broken = review.data?.steps.filter((step) => step.error) ?? [];
  const body = { code_snippet: code, model: model || null };
  return (
    <LabShell
      info={REVIEW_LAB}
      missing={code.trim() ? null : t('paste some Python')}
      actions={
        <>
          <CostNote project={project?.slug ?? ''} work={code.trim() ? { lab: { lab: 'review', path: '/review', body } } : null} />
          <Button variant="primary" onClick={() => review.mutate()} busy={review.isPending} disabled={!code.trim()}>
            <Play aria-hidden className="size-4" /> {t('Review')}
          </Button>
        </>
      }
    >
      <LabSides
        wide="left"
        left={
          <Card className="overflow-hidden">
            <CardHeader
              title={t('Code')}
              note="python"
              actions={
                !editing && (
                  <Button size="sm" onClick={() => setEditing(true)}>
                    <Pencil aria-hidden className="size-3.5" /> {t('Edit')}
                  </Button>
                )
              }
            />
            {editing ? (
              <div className="px-[18px] pb-4">
                <TextAreaField label={t('Source')} rows={16} value={code} onChange={(event) => setCode(event.target.value)} spellCheck={false} />
              </div>
            ) : (
              <MarkedCode code={code} findings={found} />
            )}
            <div className="border-t border-line px-[18px] py-4">
              <ModelSelect value={model} onChange={setModel} />
            </div>
          </Card>
        }
        right={
          <>
            {review.error && <ErrorState error={review.error} />}
            {broken.map((step) => (
              <InfoBox key={step.agent} Icon={TriangleAlert} tone="warn">
                {t('{0} did not finish: {1}', AREAS[step.agent as keyof typeof AREAS] ?? step.agent, step.error)}
              </InfoBox>
            ))}
            <Card className="overflow-hidden">
              <CardHeader title={t('Findings')} note={review.data && (found.length ? t('{0} to fix', found.length) : undefined)} />
              {review.isPending ? (
                <LongWait />
              ) : !review.data ? (
                <EmptyState title={t('No review yet.')}>{t('Tools read the code first, then a model looks for what they missed.')}</EmptyState>
              ) : found.length === 0 ? (
                <p className="flex items-center gap-2.5 border-t border-line px-[18px] py-4 text-sm text-ink">
                  <Check aria-hidden className="size-4 text-pass-bar" /> {t('The tools and the model found nothing.')}
                </p>
              ) : (
                <ul>
                  {found.map((finding, index) => (
                    <Finding key={index} finding={finding} />
                  ))}
                </ul>
              )}
            </Card>
            {review.data && (
              <Card>
                <CardHeader title={t('Summary')} actions={<ModelName name={review.data.model} className="text-xs text-ink-muted" />} />
                <p className="px-[18px] pb-4 text-sm leading-relaxed whitespace-pre-wrap text-ink-soft">{review.data.review}</p>
              </Card>
            )}
          </>
        }
      />
    </LabShell>
  );
}

function Finding({ finding }: { finding: ReviewFinding }) {
  const model = finding.source === 'llm';
  return (
    <li className="eb-enter flex gap-2.5 border-t border-line px-[18px] py-3.5">
      <X aria-label={finding.severity} className={cn('mt-0.5 size-4 shrink-0', TONES[finding.severity])} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-semibold break-words text-strong">{finding.message}</span>
        <span className="text-xs text-ink-muted" title={finding.rule}>
          {model ? t('found by the model, check it before you act on it') : t('found by {0}', AREAS[finding.agent])}
        </span>
      </span>
      {finding.line !== null && <span className="shrink-0 text-xs text-ink-muted">{t('line {0}', finding.line)}</span>}
    </li>
  );
}

/** The code with its numbers; the lines with a finding are marked. */
function MarkedCode({ code, findings }: { code: string; findings: ReviewFinding[] }) {
  const marked = new Set(findings.map((finding) => finding.line));
  return (
    <ol className="overflow-x-auto pb-3 font-mono text-[13px] leading-[1.6]">
      {code.split('\n').map((text, index) => (
        <li key={index} className={cn('flex min-w-max gap-4 px-[18px] py-[3px]', marked.has(index + 1) && 'bg-fail-bg')}>
          <span aria-hidden className="w-6 shrink-0 text-right text-ink-muted select-none">
            {index + 1}
          </span>
          <span className="whitespace-pre text-ink">{text || ' '}</span>
        </li>
      ))}
    </ol>
  );
}
