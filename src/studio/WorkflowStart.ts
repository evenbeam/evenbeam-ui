import type { AgentDatasets, AssetRecord, GateSettingsView, SuiteDetail, Version, Workflow } from '../api/types';
import { FlowDraft } from '../flow/FlowDraft';
import { t } from '../i18n';
import { nodeValue } from './nodeValue';

type Suite = SuiteDetail['suite'];
type Config = Record<string, unknown>;

/** The main settings of a workflow, shown before it opens. */
export interface Fill {
  label: string;
  value: string;
}

/** The agent types whose gate is a straight line of nodes. */
export const PLAIN = ['chat', 'extraction'];

const SHOWN: [type: string, label: string][] = [
  ['dataset_loader', t('Dataset')],
  ['agent_flow', t('Agent flow')],
  ['model_ref', t('Model')],
  ['prompt_template', t('Prompt')],
  ['gate', t('Gate')],
];

/** Who answers the questions: one call of a model, or the whole flow of an agent as one node. */
type Answerer = { model: Config; prompt: Config } | { flow: Config };

interface VersionParts {
  slug: string;
  dataset: Config;
  answerer: Answerer;
}

const RATES = ['json_valid', 'schema_valid', 'enum_valid', 'match', 'determinism'];

/** Builds the gate of an agent version as a workflow: the same nodes and settings as the suite uses. */
export class WorkflowStart {
  private readonly nodes: Workflow['nodes'] = [];
  private readonly edges: NonNullable<Workflow['edges']> = [];

  private constructor(private readonly suite: Suite) {}

  /** False for a suite that needs nodes outside the usual line, like a code review or a judge. */
  static fits(suite: Suite): boolean {
    const rates = Object.entries(suite.checks).filter(([, check]) => check && 'min_ci_lower' in check);
    return !suite.review && rates.every(([name]) => RATES.includes(name));
  }

  static ofVersion(version: Version, suite: Suite, settings?: GateSettingsView, datasets?: AgentDatasets, documents: AssetRecord[] = []): Workflow {
    const { slug, dataset, answerer } = WorkflowStart.values(version, suite, datasets, documents);
    return new WorkflowStart(suite).build(`${slug}-gate`, dataset, answerer, settings);
  }

  /** Only the questions and who answers them. The user builds the rest. */
  static partsOf(version: Version, suite: Suite, datasets?: AgentDatasets, documents: AssetRecord[] = []): Workflow {
    const { slug, dataset, answerer } = WorkflowStart.values(version, suite, datasets, documents);
    const start = new WorkflowStart(suite);
    start.node('dataset', 'dataset_loader', dataset);
    if ('flow' in answerer) {
      start.answer(answerer);
    } else {
      start.node('model', 'model_ref', answerer.model);
      start.node('prompt', 'prompt_template', answerer.prompt);
    }
    return { name: slug, nodes: start.nodes, edges: start.edges };
  }

  /** A run fixes the documents: a name can mean another document tomorrow. */
  private static pinned(flow: FlowDraft, documents: AssetRecord[]): Config {
    const steps = flow.steps.map((step) =>
      step.kind === 'search' ? { ...step, corpus_ref: documents.find((item) => item.name === step.corpus_ref)?.latest?.sha256 ?? step.corpus_ref } : step,
    );
    return { steps };
  }

  private static values(version: Version, suite: Suite, datasets: AgentDatasets | undefined, documents: AssetRecord[]): VersionParts {
    const { spec } = version;
    const upload = datasets?.versions.find((item) => item.current);
    const dataset = upload ? { ...WorkflowStart.dataset(suite), sha256: upload.sha256, name: upload.label.replace(/(@| v)\d+$/, ''), version: String(upload.number) } : WorkflowStart.dataset(suite);
    const params = spec.params ?? {};
    const model = { alias: spec.model, model: '', temperature: params.temperature ?? 0, max_tokens: params.max_tokens ?? 512 };
    const prompt = { name: spec.prompt.name, version: spec.prompt.version ?? '1', system: spec.prompt.system ?? '', template: spec.prompt.template };
    const slug = version.ref.split('/').pop()!.split('@')[0];
    const flow = FlowDraft.ofSpec(spec);
    if (flow.steps.length === 1) return { slug, dataset, answerer: { model, prompt } };
    // The questions need only what the steps read.
    return { slug, dataset: { ...dataset, fields: flow.inputs() }, answerer: { flow: WorkflowStart.pinned(flow, documents) } };
  }

  /** A suite without an agent: the caller gives a dataset of the project, a model and a prompt. */
  static ofSuite(suite: Suite, dataset: Config | undefined, model: Config, prompt: Config): Workflow {
    return new WorkflowStart(suite).build(`${suite.name}-gate`, { ...WorkflowStart.dataset(suite), ...dataset }, { model, prompt });
  }

  static fills(workflow: Workflow): Fill[] {
    return SHOWN.flatMap(([type, label]) => {
      const node = workflow.nodes.find((item) => item.type === type);
      return node ? [{ label, value: nodeValue(type, node.config ?? {}) }] : [];
    });
  }

  /** The lowest accepted end of each rate, and the longest accepted p95. */
  static limits(suite: Suite, settings?: GateSettingsView): { rates: Record<string, number>; p95: number | null } {
    const rates: Record<string, number> = {};
    for (const [name, check] of Object.entries(suite.checks)) if (check && 'min_ci_lower' in check) rates[name] = settings?.settings.rates?.[name] ?? check.min_ci_lower;
    return { rates, p95: settings?.settings.p95_max_s ?? suite.checks.latency?.p95_max_s ?? null };
  }

  /** The fields that the suite reads. The sample file of the suite stays out: its result says nothing about an agent. */
  private static dataset(suite: Suite): Config {
    const { expected_field: expected, fields } = suite.dataset;
    return { path: '', sha256: null, name: '', version: '1', id_field: 'id', expected_field: expected ?? null, fields: fields ?? [] };
  }

  private build(name: string, dataset: Config, answerer: Answerer, settings?: GateSettingsView): Workflow {
    const { suite } = this;
    const { rates, p95 } = WorkflowStart.limits(suite, settings);
    const used: Record<string, number> = {};
    const score = (check: string, from: string) => {
      if (rates[check] === undefined) return;
      used[check] = rates[check];
      this.line(from, 'gate.rates');
      this.line(from, 'report.rates');
    };
    this.node('dataset', 'dataset_loader', dataset);
    this.answer(answerer);
    if (suite.json_schema) {
      this.check('schema', 'schema_check', { json_schema: suite.json_schema });
      for (const check of ['json_valid', 'schema_valid', 'enum_valid']) score(check, `schema.${check}`);
    }
    if (suite.scorer && rates.match !== undefined) {
      this.check('match', 'match_scorer', { name: 'match', scorer: suite.scorer });
      score('match', 'match.rate');
    }
    if (rates.determinism !== undefined) {
      this.check('determinism', 'determinism_check', {});
      score('determinism', 'determinism.rate');
    }
    if (p95 !== null) {
      this.check('latency', 'latency_profile', {});
      this.line('latency.latency', 'gate.latency');
      this.line('latency.latency', 'report.latency');
    }
    this.node('gate', 'gate', { rates: used, p95_max_s: p95, confidence: 0.95, min_n_rate: suite.min_n.rate, min_n_latency: suite.min_n.latency });
    this.node('report', 'report', {});
    this.line('gate.verdict', 'report.verdict');
    return { name, nodes: this.nodes, edges: this.edges };
  }

  private answer(answerer: Answerer): void {
    const { reruns, concurrency } = this.suite;
    if ('flow' in answerer) {
      this.node('answers', 'agent_flow', { flow: answerer.flow, reruns, concurrency });
    } else {
      this.node('model', 'model_ref', answerer.model);
      this.node('prompt', 'prompt_template', answerer.prompt);
      this.node('answers', 'generate', { reruns, concurrency });
      this.line('model.model', 'answers.model');
      this.line('prompt.prompt', 'answers.prompt');
    }
    this.line('dataset.dataset', 'answers.dataset');
  }

  private check(id: string, type: string, config: Config): void {
    this.node(id, type, config);
    this.line('answers.predictions', `${id}.predictions`);
  }

  private node(id: string, type: string, config: Config): void {
    this.nodes.push({ id, type, config });
  }

  private line(from: string, to: string): void {
    const [source, sourcePort] = from.split('.');
    const [target, targetPort] = to.split('.');
    this.edges.push({ source, source_port: sourcePort, target, target_port: targetPort });
  }
}
