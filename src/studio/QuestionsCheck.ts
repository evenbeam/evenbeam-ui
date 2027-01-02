import { t } from '../i18n';
import { OwnQuestions } from '../agent/OwnQuestions';
import type { StudioNode } from './model';
import type { SavedValues } from './SavedValues';

/** The answers that show the time of 95% of them. */
const TIMED = 59;
/** The server's value when the node has none. */
const MARGIN = 0.05;
/** The sample questions that come with the suites. */
const SAMPLES = 'suites/';

type Config = Record<string, unknown>;

/** Says before a run if the questions of a workflow can give a verdict. */
export class QuestionsCheck {
  private constructor(
    readonly kind: 'none' | 'sample' | 'few',
    readonly state: string,
    readonly title: string,
    readonly why: string,
  ) {}

  /** A run without own questions says nothing about the agent, so it does not start. */
  get stops(): boolean {
    return this.kind !== 'few';
  }

  /** How many questions a gate node needs before it can say PASS. */
  static needs(gate: Config | undefined, paired: Config | undefined): { least: number; strictest: number; margin: number | null } {
    const strictest = Math.min(0.999, Math.max(0, ...Object.values((gate?.rates ?? {}) as Record<string, number>).map(Number)));
    const margin = paired ? Number(paired.margin ?? MARGIN) : null;
    const least = Math.max(Number(gate?.min_n_rate ?? 0), OwnQuestions.rates(strictest), margin ? OwnQuestions.pairs(margin) : 0, gate?.p95_max_s ? TIMED : 0);
    return { least, strictest, margin };
  }

  /** Null: nothing to say. */
  static of(nodes: StudioNode[], values: SavedValues): QuestionsCheck | null {
    const config = nodes.find((node) => node.data.spec.type === 'dataset_loader')?.data.config;
    if (!config) return null;
    if (!config.sha256 && !config.path)
      return new QuestionsCheck('none', t('NO QUESTIONS'), t('Choose your questions'), t('Upload a dataset to this project, then choose it in the dataset node. A run asks only your own questions.'));
    if (!config.sha256 && String(config.path).startsWith(SAMPLES))
      return new QuestionsCheck('sample', t('NOT YOUR DATA'), t('This is a sample file, not your data'), t('Its result says nothing about your agent, so it does not run. Choose a dataset of this project in the dataset node.'));
    const gate = nodes.find((node) => node.data.spec.type === 'gate')?.data.config;
    const rows = values.rows(String(config.sha256));
    const { least, strictest, margin } = QuestionsCheck.needs(gate, nodes.find((node) => node.data.spec.type === 'compare_paired')?.data.config);
    if (!gate || rows === undefined || rows >= least) return null;
    return new QuestionsCheck('few', t('FEW QUESTIONS'), t('{0} of {1} questions', rows, least), `${t('You can run it and read the answers. The gate cannot say PASS yet: add {0} more questions.', least - rows)} ${new OwnQuestions('', rows, least, strictest, false, margin).reason}`);
  }
}
