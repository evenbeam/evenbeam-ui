import { Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { NodeRun, Workflow } from '../../api/types';
import { Button } from '../../components/ui';
import { t } from '../../i18n';
import { FlowSteps } from '../FlowSteps';
import type { StudioEdge, StudioNode } from '../model';
import { nodeSay } from '../nodeArt';
import { NodePicture } from '../NodePicture';
import type { SavedValues } from '../SavedValues';
import { SchemaForm } from '../SchemaForm';
import { AnswersSettings } from './AnswersSettings';
import { GateSettings } from './GateSettings';
import { ModelSettings } from './ModelSettings';
import { PromptSettings } from './PromptSettings';
import { QuestionsSettings } from './QuestionsSettings';
import { RuleSettings } from './RuleSettings';

export type Config = Record<string, unknown>;

/** What a settings form of one node type gets. */
export interface SettingsProps {
  node: StudioNode;
  nodes: StudioNode[];
  edges: StudioEdge[];
  project: string;
  workflow: Workflow;
  values: SavedValues;
  onChange: (config: Config) => void;
}

interface NodeSettingsProps extends SettingsProps {
  readOnly: boolean;
  run?: NodeRun;
  source: (field: string) => string | undefined;
  original?: Config;
  onDelete: () => void;
}

const FORMS: Record<string, (props: SettingsProps) => ReactNode> = {
  dataset_loader: QuestionsSettings,
  model_ref: ModelSettings,
  prompt_template: PromptSettings,
  generate: AnswersSettings,
  agent_flow: AnswersSettings,
  match_scorer: RuleSettings,
  gate: GateSettings,
};

/** The settings of the chosen node: what it does, its form, and what that means (canvas: Studio, settings). */
export function NodeSettings({ readOnly, run, source, original, onDelete, ...props }: NodeSettingsProps) {
  const { spec, config, issues } = props.node.data;
  const Form = FORMS[spec.type];
  return (
    <div className="grid lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
      <div className="eb-loop-host flex flex-col items-start gap-3 border-b border-line px-6 py-5 lg:border-r lg:border-b-0">
        <span className="block h-[46px]">
          <NodePicture type={spec.type} className="origin-top-left scale-[1.2]" />
        </span>
        <p className="text-[13px] leading-[1.45] text-ink-soft">{nodeSay(spec.type) || spec.description}</p>
        {run?.error_message && <p className="text-[13px] break-words text-fail">{run.error_message}</p>}
        {!readOnly && (
          <Button size="sm" variant="ghost" onClick={onDelete} className="-ml-2.5 text-ink-muted">
            <Trash2 aria-hidden className="size-4" /> {t('Delete the node')}
          </Button>
        )}
      </div>
      <fieldset disabled={readOnly} className="min-w-0">
        <legend className="sr-only">{t('Settings')}</legend>
        {issues.length > 0 && (
          <ul className="flex flex-col gap-1 border-b border-line px-6 py-3 text-[13px] text-fail">
            {issues.map((issue) => (
              <li key={`${issue.code}-${issue.port ?? ''}-${issue.message}`}>{issue.message}</li>
            ))}
          </ul>
        )}
        {Form ? (
          <Form {...props} />
        ) : (
          <div className="px-6 py-5">
            <SchemaForm wide schema={FlowSteps.without(spec.config_schema)} value={config} onChange={props.onChange} source={source} original={original} />
          </div>
        )}
      </fieldset>
    </div>
  );
}
