import {
  Archive,
  Boxes,
  BrainCircuit,
  Cloud,
  Database,
  Download,
  FileSearch,
  FileText,
  FlaskConical,
  Gauge,
  GitPullRequestArrow,
  History,
  KeyRound,
  Layers,
  LineChart,
  ListChecks,
  MessageSquareText,
  MessagesSquare,
  Moon,
  Settings2,
  ShieldCheck,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import type { Access } from '../auth/access';
import { t } from '../i18n';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** One line under the label in the menu. */
  hint?: string;
  /** Hide the item from users who cannot use the page. */
  visible?: (access: Access) => boolean;
  /** Other pages of the same area: the tabs of the page show them. */
  within?: string[];
  /** The title over the item, in a menu with columns. */
  column?: string;
  /** The menu shows how many of these the project has. */
  counts?: 'dataset' | 'prompt' | 'corpus' | 'import';
  /** The lab of the page: hidden when the deployment does not run it. */
  lab?: string;
}

/** A group of the top bar. A group with one item is a plain link. */
export interface NavGroup {
  label: string;
  items: NavItem[];
  /** The `data-tour` of the button; without it: the first page. */
  tour?: string;
}

const admin = (access: Access) => access.canAdmin('platform.admin');

export const NAVIGATION: NavGroup[] = [
  { label: t('Fleet'), items: [{ label: t('Fleet'), to: '/fleet', icon: Gauge }] },
  { label: t('Agents'), items: [{ label: t('Agents'), to: '/agents', icon: Boxes }] },
  { label: t('Gates'), items: [{ label: t('Gates'), to: '/gates', icon: GitPullRequestArrow, within: ['/suites'] }] },
  {
    label: t('Data'),
    items: [
      { label: t('Datasets'), to: '/datasets', icon: Database, hint: t('Questions with the right answer'), counts: 'dataset' },
      { label: t('Prompts'), to: '/prompts', icon: MessageSquareText, hint: t('Every text that you send to a model'), counts: 'prompt' },
      { label: t('Documents'), to: '/documents', icon: FileText, hint: t('What an agent searches before it answers'), counts: 'corpus' },
      { label: t('From production'), to: '/imports', icon: Download, hint: t('Real questions of your users'), counts: 'import' },
    ],
  },
  {
    label: t('Build'),
    items: [
      { label: t('Workflow Studio'), to: '/studio/flow', icon: Workflow, hint: t('Build an agent or a test workflow'), within: ['/studio'] },
      { label: t('Try models'), to: '/try', icon: MessagesSquare, hint: t('One question, up to four models') },
      { label: t('Runs'), to: '/runs', icon: History, hint: t('Every run of a workflow') },
      { label: t('Labs'), to: '/labs', icon: FlaskConical, hint: t('Test one idea before you build it') },
    ],
  },
  {
    label: t('Operate'),
    tour: '/operate',
    items: [
      { label: t('Nightly checks'), to: '/checks', icon: Moon, column: t('Watch') },
      { label: t('Usage'), to: '/observability', icon: LineChart, column: t('Watch') },
      { label: t('Audit log'), to: '/audit', icon: History, column: t('Watch'), visible: (access) => access.canAdmin('audit.read') },
      { label: t('Projects'), to: '/projects', icon: Layers, column: t('Team') },
      { label: t('Teams'), to: '/teams', icon: Users, column: t('Team') },
      { label: t('People and keys'), to: '/access', icon: KeyRound, column: t('Team') },
      { label: t('Daily tokens'), to: '/tokens', icon: Gauge, column: t('Team'), visible: admin },
      { label: t('Providers'), to: '/providers', icon: Cloud, column: t('System'), visible: admin },
      // The state of the labs; the Labs of the Build menu open them.
      { label: t('Labs'), to: '/operate/labs', icon: FlaskConical, column: t('System') },
      { label: t('Settings'), to: '/settings', icon: Settings2, column: t('System'), visible: admin },
      { label: t('Archive'), to: '/archive', icon: Archive, column: t('System') },
    ],
  },
];

/** The labs of the Labs page; each is hidden when the deployment does not run it. */
export const LABS: (NavItem & { lab: string; nodes: string[]; what: string })[] = [
  { label: t('RAG'), to: '/labs/rag', icon: FileSearch, lab: 'rag', nodes: ['rag_benchmark'], what: t('Compare chunking, retrieval and the faithfulness of answers on a corpus.') },
  { label: t('Prompt'), to: '/labs/prompt', icon: MessageSquareText, lab: 'prompt', nodes: ['prompt_evaluate'], what: t('A/B test prompt versions on a dataset with an LLM judge.') },
  { label: t('Schema'), to: '/labs/schema', icon: ListChecks, lab: 'schema', nodes: ['schema_extract', 'schema_extract_set', 'schema_probe_set'], what: t('Check that answers fit a JSON schema. Field accuracy for extraction agents.') },
  { label: t('Memory'), to: '/labs/memory', icon: BrainCircuit, lab: 'memory', nodes: ['memory_chat', 'memory_chat_set', 'memory_consistency_check'], what: t('Test what an agent keeps between turns: recall and leaks.') },
  { label: t('Review'), to: '/labs/review', icon: ShieldCheck, lab: 'review', nodes: ['code_review'], what: t('Code review with team rules. Security recall and finding precision.') },
];

/** True when the path is the page of the item or a page of its area. */
export const isInside = (item: NavItem, path: string): boolean => [item.to, ...(item.within ?? [])].some((page) => path === page || path.startsWith(`${page}/`));

export const HOME_PATH = '/fleet';
