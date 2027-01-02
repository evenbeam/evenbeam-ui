import { expect, it } from 'vitest';
import { RunWords } from './RunWords';

it.each([
  ['rate · match', 'Accuracy'],
  ['match', 'Accuracy'],
  ['latency p95 s', 'p95'],
  ['latency TTFT p95 s', 'First token p95'],
  ['run_time_s', 'Time of the run'],
])('names the result %s', (metric, name) => expect(RunWords.result(metric)).toBe(name));
