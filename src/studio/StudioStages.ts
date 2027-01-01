import type { Run } from '../api/types';
import { t } from '../i18n';
import { GateProgress } from '../gates/GateProgress';
import type { StudioNode } from './model';
import { stageOf, STAGES, type StageKey } from './stages';

export interface StageView {
  key: StageKey;
  name: string;
  text: string;
  state: 'done' | 'now' | 'held' | 'failed' | 'open';
  /** 0 to 1: the line under it. */
  share: number;
}

/** The four parts of the workflow with what each of them has or does now. */
export class StudioStages {
  /** ``questions``: how many rows the dataset node has; undefined: not known here. ``run``: the run on the canvas, when it belongs to the nodes. */
  static of(nodes: StudioNode[], missing: StageKey | null, questions: number | undefined, run: Run | undefined, verdict: string | null): StageView[] {
    const first = STAGES.find(({ key }) => !nodes.some((node) => stageOf(node.data.spec) === key))?.key ?? 'data';
    return STAGES.map(({ key, name }) => {
      const own = nodes.filter((node) => stageOf(node.data.spec) === key);
      const text = StudioStages.text(key, own, questions, run, verdict);
      if (run) return { key, name, text, ...StudioStages.working(own, run) };
      const now = (missing ?? first) === key;
      return { key, name, text, state: now ? 'now' : missing && own.length ? 'done' : 'open', share: now ? 0.5 : missing && own.length ? 1 : 0 };
    });
  }

  private static working(own: StudioNode[], run: Run): Pick<StageView, 'state' | 'share'> {
    const states = own.map((node) => run.nodes.find((item) => item.node_id === node.id)).filter((node) => node !== undefined);
    const done = states.filter((node) => node.status === 'succeeded').length;
    if (states.some((node) => node.status === 'failed')) return { state: 'failed', share: 1 };
    if (states.length > 0 && done === states.length) return { state: 'done', share: 1 };
    const started = done > 0 || states.some((node) => node.status === 'running' || (node.answered ?? 0) > 0);
    if (!started) return { state: 'open', share: 0 };
    const asked = states.find((node) => node.total);
    return { state: run.status === 'running' ? 'now' : 'held', share: asked ? (asked.answered ?? 0) / asked.total! : Math.max(0.15, done / states.length) };
  }

  private static text(key: StageKey, own: StudioNode[], questions: number | undefined, run: Run | undefined, verdict: string | null): string {
    if (own.length === 0) return '';
    if (key === 'data') return questions === undefined ? '' : questions === 1 ? t('1 question') : t('{0} questions', questions);
    if (key === 'answer') {
      const count = run && GateProgress.answers(run);
      if (count) return t('{0} of {1}', count.done, count.total);
      const times = Number(own.find((node) => node.data.config.reruns)?.data.config.reruns ?? 1);
      return times > 1 ? t('{0} times each', times) : t('once each');
    }
    if (key === 'check') {
      const checks = run?.nodes.flatMap((node) => (node.outputs?.verdict as { checks?: { verdict: string }[] } | undefined)?.checks ?? []) ?? [];
      if (checks.length) return t('{0} of {1} passed', checks.filter((check) => check.verdict === 'PASS').length, checks.length);
      return own.length === 1 ? t('1 check') : t('{0} checks', own.length);
    }
    return verdict ? t(verdict) : t('PASS or FAIL');
  }
}
