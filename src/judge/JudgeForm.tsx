import { useState } from 'react';
import { ModelPlace } from '../agent/ModelPlace';
import { useModels, useSaveGateSettings, useVersions } from '../api/queries';
import type { Agent, EstimateRequest, GateSettingsView, JudgeSamples } from '../api/types';
import { Spinner, StepForm, TextAreaField, useToast, type FormStep } from '../components/ui';
import { t } from '../i18n';
import { useKept } from '../lib/useKept';
import { cn } from '../lib/utils';
import { TokensLeft } from '../projects/TokensLeft';
import { Agreement } from './Agreement';
import { CompareJudge } from './CompareJudge';
import { LowEnd } from './LowEnd';
import { MarkAnswers } from './MarkAnswers';
import { useJudgeOpinions } from './useJudgeOpinions';

const QUESTION = 'Is the answer correct and does it name the reason? Answer yes or no.';

/** Model, question, the marks of a person, the comparison, the limit: then the judge may decide. */
export function JudgeForm({ agent, view, from, onDone, onCancel }: { agent: Agent; view: GateSettingsView; from: JudgeSamples; onDone: () => void; onCancel?: () => void }) {
  const now = view.settings.judge ?? view.suite_judge;
  const samples = from.samples;
  const [at, setAt] = useState(0);
  const [form, change, forgetForm] = useKept(`judge.${agent.project}/${agent.slug}`, {
    judge: now?.model ?? '',
    question: now?.question ?? QUESTION,
    limit: now?.min_ci_lower ?? 0.7,
    gate: from.gate_id,
    marks: {} as Record<string, boolean>,
  });
  const { judge, question, limit } = form;
  // The marks are about the answers of one gate. Another judge or question does not change them.
  const marks = form.gate === from.gate_id ? form.marks : {};
  const { opinions, error, reads, read, forget } = useJudgeOpinions(agent.project, agent.slug);
  const agreement = new Agreement(samples, marks, opinions);
  const save = useSaveGateSettings(agent.project, agent.slug);
  const toast = useToast();
  const start = () =>
    void read(
      judge,
      question.trim(),
      samples.map((sample) => sample.item_id),
    );
  /** The answers that the judge did not read yet. */
  const rest = (): EstimateRequest => {
    const left = samples.filter((sample) => !opinions[sample.item_id]);
    const length = left.reduce((sum, sample) => sum + sample.answer.length + JSON.stringify(sample.fields).length, 0) / Math.max(1, left.length);
    return { questions: [{ model: judge, text: question.padEnd(question.length + Math.ceil(length)), times: Math.max(1, left.length), max_tokens: 64 }] };
  };
  const steps: FormStep[] = [
    {
      title: t('Model'),
      why: t('The judge reads each answer and says good or bad. Take another model than the one of the agent.'),
      ready: Boolean(judge),
      content: (
        <JudgeModels
          agent={agent}
          value={judge}
          onChange={(model) => {
            change({ judge: model });
            forget();
          }}
        />
      ),
    },
    {
      title: t('Question'),
      why: t('Say exactly what a good answer is. The judge answers only yes or no.'),
      ready: question.trim().length >= 5,
      content: (
        <TextAreaField
          label={t('Question to the judge')}
          rows={5}
          maxLength={2000}
          value={question}
          className="font-sans text-sm"
          onChange={(event) => {
            change({ question: event.target.value });
            forget();
          }}
        />
      ),
    },
    {
      title: t('Your opinion'),
      why: t('Mark {0} answers of the last gate yourself. What the judge says comes after.', samples.length),
      ready: samples.every((sample) => sample.item_id in marks),
      content: (
        <>
          <p className="rounded-xl bg-well px-4 py-3 text-sm font-medium whitespace-pre-wrap text-strong">{question}</p>
          <MarkAnswers samples={samples} marks={marks} onMarks={(next) => change({ marks: next, gate: from.gate_id })} />
        </>
      ),
    },
    {
      title: t('Compare'),
      why: t('Does the judge say the same as you?'),
      ready: agreement.total === samples.length && agreement.enough,
      content: (
        <>
          <TokensLeft project={agent.project} />
          <CompareJudge
            project={agent.project}
            work={rest}
            judge={judge}
            total={samples.length}
            agreement={agreement}
            opinions={opinions}
            reads={reads}
            error={error}
            onRead={start}
            onChangeMark={(sample) => change({ marks: { ...marks, [sample.item_id]: !marks[sample.item_id] }, gate: from.gate_id })}
          />
        </>
      ),
    },
    {
      title: t('Limit'),
      why: t('The gate asks {0} about every answer. No answer of the judge means ERROR, never PASS.', judge),
      ready: true,
      content: <LowEnd value={limit} onChange={(low) => change({ limit: low })} />,
    },
  ];
  const finish = () =>
    save.mutate(
      { ...view.settings, judge: { model: judge, question: question.trim(), min_ci_lower: limit }, judge_agreement: agreement.kept(judge, question.trim()) },
      {
        onSuccess: () => {
          toast(t('Gate settings saved. The next gate uses them.'), 'success');
          forgetForm();
          onDone();
        },
      },
    );
  return (
    <StepForm
      label={t('Judge')}
      steps={steps}
      at={at}
      onStep={setAt}
      onNext={(step) => setAt(step + 1)}
      onCancel={onCancel}
      finish={t('Use it in the gate')}
      onFinish={finish}
      busy={save.isPending}
      error={save.error}
    />
  );
}

function JudgeModels({ agent, value, onChange }: { agent: Agent; value: string; onChange: (model: string) => void }) {
  const models = useModels(agent.project);
  const versions = useVersions(agent.project, agent.slug).data ?? [];
  const own = new Set(versions.filter((version) => version.stage !== 'retired').flatMap((version) => [version.spec.model, ...(version.spec.steps ?? []).map((step) => ('model' in step ? step.model : ''))]));
  if (models.isPending) return <Spinner />;
  return (
    <div role="radiogroup" aria-label={t('Which model judges')} className="grid max-h-96 gap-2.5 overflow-y-auto sm:grid-cols-2">
      {(models.data?.models ?? []).map((name) => (
        <label key={name} className={cn('flex cursor-pointer gap-3 rounded-xl border bg-well p-3.5', name === value ? 'border-primary-500' : 'border-line hover:border-line-strong')}>
          <input type="radio" name="judge" aria-label={name} checked={name === value} onChange={() => onChange(name)} className="mt-1 accent-[#f59e0b]" />
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold break-words text-strong">{name}</span>
            <ModelPlace place={models.data?.details?.find((item) => item.name === name)} />
            {own.has(name) && <span className="block text-xs text-warn">{t('this agent uses it: a model likes its own answers')}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}
