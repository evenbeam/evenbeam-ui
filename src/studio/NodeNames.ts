import type { NodeDescription } from '../api/types';
import { t } from '../i18n';

/** The words of the canvas for the node types and their ports. The API keeps its own names. */
export class NodeNames {
  private static readonly TITLES: Record<string, string> = {
    dataset_loader: t('Questions'),
    model_ref: t('Model'),
    prompt_template: t('Prompt'),
    generate: t('Answers'),
    agent_flow: t('Agent flow'),
    match_scorer: t('Accuracy'),
    determinism_check: t('Same answer twice'),
    latency_profile: t('Speed'),
    model_judge: t('Judge'),
    service_check: t('Your service'),
    schema_check: t('Fields of the answer'),
    compare_paired: t('Against live'),
    gate: t('Gate'),
    report: t('Report'),
    retrieve: t('Search'),
  };

  private static readonly PORTS: Record<string, string> = { dataset: t('rows'), predictions: t('answers'), rate: t('score'), rates: t('scores'), latency: t('speed'), comparison: t('against live'), scores: t('each row') };

  static plain(specs: NodeDescription[]): NodeDescription[] {
    return specs.map((spec) => ({ ...spec, title: NodeNames.TITLES[spec.type] ?? spec.title }));
  }

  static port(name: string): string {
    return NodeNames.PORTS[name] ?? name.replaceAll('_', ' ');
  }
}
