import type { Estimate, ModelLimitChange, ModelTokenReport, OwnModelTokens, PersonLimits } from '../api/types';
import { DemoData } from './data';

/** The daily tokens of each person in the demo, and what a piece of work would use. */
export class DemoTokens {
  private static everybody: number | null = 100_000;
  private static readonly own = new Map<string, number>();
  private static readonly limits = new Map<string, Omit<ModelLimitChange, 'model'>>([['groq-gpt-oss-120b', { tokens_per_person: 15_000, tokens_for_all: 75_000, instead: 'llama3.2:3b', people: {}, projects: {} }]]);

  static mostOf(username: string): number | null {
    return DemoTokens.own.get(username) ?? DemoTokens.everybody;
  }

  static people(): PersonLimits {
    return {
      tokens_per_day: DemoTokens.everybody,
      days: [88_000, 120_000, 64_000, 71_000, 142_000, 160_000, 133_200].map((tokens, at) => ({ day: new Date(Date.now() - (6 - at) * 86_400_000).toISOString().slice(0, 10), tokens })),
      people: DemoData.users.map((user, at) => ({ username: user.username, display_name: user.display_name, own: DemoTokens.own.get(user.username) ?? null, tokens_today: user.username === DemoData.me.username ? 31_000 : (at * 7_300) % 90_000 })),
    };
  }

  static set(username: string | undefined, tokens: number | null): PersonLimits {
    if (username === undefined) DemoTokens.everybody = tokens;
    else if (tokens === null) DemoTokens.own.delete(username);
    else DemoTokens.own.set(username, tokens);
    return DemoTokens.people();
  }

  static models(): ModelTokenReport {
    const names = DemoData.users.slice(0, 3).map((user) => user.username);
    const used: [string, number, number[]][] = [
      ['llama3.2:3b', 402, [22_000, 18_000, 8_200]],
      ['groq-gpt-oss-120b', 180, [10_500, 12_400, 0]],
    ];
    const models = used.map(([model, requests, tokens]) => ({
      model,
      requests_today: requests,
      tokens_today: tokens.reduce((sum, one) => sum + one, 0),
      people: Object.fromEntries(names.map((name, at) => [name, tokens[at]] as const).filter(([, one]) => one > 0)),
      limit: DemoTokens.limits.get(model) ?? null,
    }));
    const unused = [...DemoTokens.limits].filter(([name]) => !used.some(([model]) => model === name));
    return {
      day: new Date().toISOString().slice(0, 10),
      models: [...models, ...unused.map(([model, limit]) => ({ model, requests_today: 0, tokens_today: 0, people: {}, limit }))],
      hours: [],
    };
  }

  /** What one person may still use of each model. */
  static ofPerson(username: string): OwnModelTokens[] {
    return DemoTokens.models().models.map(({ model, people, limit }) => {
      const used = people[username] ?? 0;
      const most = limit?.tokens_per_person ?? null;
      return { model, tokens_today: used, tokens_left: most === null ? null : Math.max(0, most - used) };
    });
  }

  static limitModel(body: Record<string, unknown>): ModelTokenReport {
    const { model, ...limit } = body as unknown as ModelLimitChange;
    DemoTokens.limits.set(model, limit);
    return DemoTokens.models();
  }

  /** The demo asks no model: an example of a gate, or of one question. */
  static estimate(body: object): Estimate {
    const calls = 'questions' in body && Array.isArray(body.questions) ? body.questions.length : 'lab' in body ? 1 : 64;
    const tokens = calls * 206;
    const left = DemoTokens.mostOf(DemoData.me.username);
    return {
      calls,
      tokens,
      most_tokens: calls * 640,
      cost: null,
      models: [{ model: 'llama3.2:3b', provider: 'ollama', calls, prompt_tokens: calls * 180, completion_tokens: calls * 26, most_tokens: calls * 640, cost: null }],
      tokens_left: left === null ? null : Math.max(0, left - 31_000),
    };
  }
}
