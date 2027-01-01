import type { Estimate, PersonLimits } from '../api/types';
import { DemoData } from './data';

/** The daily tokens of each person in the demo, and what a piece of work would use. */
export class DemoTokens {
  private static everybody: number | null = 100_000;
  private static readonly own = new Map<string, number>();

  static mostOf(username: string): number | null {
    return DemoTokens.own.get(username) ?? DemoTokens.everybody;
  }

  static people(): PersonLimits {
    return {
      tokens_per_day: DemoTokens.everybody,
      people: DemoData.users.map((user, at) => ({ username: user.username, display_name: user.display_name, own: DemoTokens.own.get(user.username) ?? null, tokens_today: user.username === DemoData.me.username ? 31_000 : (at * 7_300) % 90_000 })),
    };
  }

  static set(username: string | undefined, tokens: number | null): PersonLimits {
    if (username === undefined) DemoTokens.everybody = tokens;
    else if (tokens === null) DemoTokens.own.delete(username);
    else DemoTokens.own.set(username, tokens);
    return DemoTokens.people();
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
