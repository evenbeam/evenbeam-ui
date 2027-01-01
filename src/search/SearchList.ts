import { Bot, Database, FileText, MessageSquareText, Play, Plus, ShieldCheck, type LucideIcon } from 'lucide-react';
import type { AssetRecord, GateRun, PromptRecord } from '../api/types';
import type { AgentRelease } from '../fleet/AgentRelease';
import { t } from '../i18n';
import type { NavGroup } from '../layout/navigation';
import { formatAgo } from '../lib/format';

export interface SearchItem {
  key: string;
  part: 'go' | 'do';
  name: string;
  note?: string;
  /** What kind of thing it is, in one word. */
  kind?: string;
  to: string;
  icon: LucideIcon;
}

/** Everything that the search can open or start. */
export interface SearchSource {
  agents: AgentRelease[];
  datasets: AssetRecord[];
  documents: AssetRecord[];
  prompts: PromptRecord[];
  gates: GateRun[];
  pages: NavGroup[];
  can: (permission: string, project: string) => boolean;
}

/** The things of the project by name: names that start with the words come first. */
export class SearchList {
  private static readonly MOST = { go: 8, do: 4 } as const;
  private readonly items: SearchItem[];

  constructor(source: SearchSource) {
    this.items = [
      ...source.agents.map(SearchList.agent),
      ...source.datasets.map((asset) => SearchList.asset(asset, Database, t('Dataset'), 'datasets')),
      ...source.prompts.map(SearchList.prompt),
      ...source.documents.map((asset) => SearchList.asset(asset, FileText, t('Documents'), 'documents')),
      ...source.gates.map(SearchList.gate),
      ...SearchList.ofPages(source.pages),
      ...source.agents.flatMap((agent) => SearchList.actions(agent, source.can)),
    ];
  }

  /** Each word must be in the name or in the note. */
  find(text: string): SearchItem[] {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const found = this.items.filter((item) => words.every((word) => `${item.name} ${item.note ?? ''}`.toLowerCase().includes(word)));
    const first = words[0] ?? '';
    const ranked = [...found].sort((a, b) => Number(b.name.toLowerCase().startsWith(first)) - Number(a.name.toLowerCase().startsWith(first)));
    return (['go', 'do'] as const).flatMap((part) => ranked.filter((item) => item.part === part).slice(0, SearchList.MOST[part]));
  }

  private static agent(agent: AgentRelease): SearchItem {
    const { head, waiting } = agent;
    const live = head.stage === 'production' ? t('v{0} live', head.number) : t('nothing live');
    const note = waiting && waiting !== head ? `${live}, ${t('v{0} is a candidate', waiting.number)}` : live;
    return { key: `agent-${agent.key}`, part: 'go', name: head.agent, note, kind: t('Agent'), to: `/agents/${agent.key}`, icon: Bot };
  }

  private static asset(asset: AssetRecord, icon: LucideIcon, kind: string, page: string): SearchItem {
    return { key: `asset-${asset.id}`, part: 'go', name: asset.name, note: asset.latest ? t('version {0}', asset.latest.number) : undefined, kind, to: `/${page}/${asset.id}`, icon };
  }

  private static prompt(prompt: PromptRecord): SearchItem {
    return { key: `prompt-${prompt.id}`, part: 'go', name: prompt.name, note: prompt.latest ? t('version {0}', prompt.latest.number) : undefined, kind: t('Prompt'), to: `/prompts/${prompt.id}`, icon: MessageSquareText };
  }

  private static gate(gate: GateRun): SearchItem {
    const version = gate.version.split('/').at(-1)!.replace('@', ' ');
    const verdict = gate.verdict ? t(gate.verdict.replaceAll('_', ' ')) : t('RUNNING');
    return { key: `gate-${gate.id}`, part: 'go', name: t('Gate #{0} of {1}', gate.id, version), note: `${verdict}, ${formatAgo(gate.created_at)}`, kind: t('Gate'), to: `/gates/${gate.id}`, icon: ShieldCheck };
  }

  private static ofPages(groups: NavGroup[]): SearchItem[] {
    return groups.flatMap((group) => group.items.map((item): SearchItem => ({ key: `page-${item.to}`, part: 'go', name: item.label, note: item.hint, kind: t('Page'), to: item.to, icon: item.icon })));
  }

  private static actions(agent: AgentRelease, can: SearchSource['can']): SearchItem[] {
    const { project, agent: name } = agent.head;
    const items: SearchItem[] = [];
    if (can('gate.run', project)) items.push({ key: `run-${agent.key}`, part: 'do', name: t('Run a gate of {0}', name), to: `/agents/${agent.key}?v=${agent.newest.number}&tab=gates`, icon: Play });
    if (can('version.create', project)) items.push({ key: `new-${agent.key}`, part: 'do', name: t('New version of {0}', name), to: `/studio${agent.head.agent_type === 'code' ? '' : '/flow'}?agent=${agent.key}`, icon: Plus });
    return items;
  }
}
