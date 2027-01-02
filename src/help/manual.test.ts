import { describe, expect, it } from 'vitest';
import { TR } from '../i18n/tr';
import { ExampleFiles } from './ExampleFiles';
import { HELP, TOPICS } from './pages';

const SOURCES = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.*', '!../i18n/tr.ts', '!./manual.ts'], { query: '?raw', import: 'default', eager: true });
const texts = TOPICS.flatMap((topic) => [topic.title, topic.lead, ...topic.sections.flat(), ...(topic.steps ?? []).flatMap((step) => [step.text, step.see ?? '', ...(step.values ?? []).flat()])]);
const fields = TOPICS.flatMap((topic) => topic.steps ?? []).flatMap((step) => step.values ?? []).map(([field]) => field);

describe('the manual', () => {
  it('names only buttons and fields that the app has', () => {
    const app = Object.values(SOURCES).join('\n');
    const names = [...new Set([...fields, ...texts.flatMap((text) => [...text.matchAll(/\[\[(.+?)\]\]/g)].map((match) => match[1]))])];
    expect(names.length).toBeGreaterThan(40);
    expect(names.filter((name) => !app.includes(`t('${name}'`))).toEqual([]);
    expect(names.filter((name) => !(name in TR))).toEqual([]);
  });

  it('has a Turkish text for each English one', () => {
    const words = texts.filter((text) => / /.test(text) && !/^\[\[[^\]]+\]\]$/.test(text) && !text.startsWith('http'));
    expect(words.filter((text) => !(text in TR))).toEqual([]);
  });

  it('opens each topic at its own address, in one folder', () => {
    const ids = TOPICS.map((topic) => topic.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(HELP.every((folder) => folder.topics.length > 0)).toBe(true);
  });

  it('gives example files that a gate takes', () => {
    const rows = ExampleFiles.text('questions').trim().split('\n').map((line) => JSON.parse(line) as { question: string; label: string });
    expect(new Set(rows.map((row) => row.question)).size).toBe(75);
    const yes = rows.filter((row) => row.label === 'yes').length;
    expect(yes).toBeGreaterThan(30);
    expect(yes).toBeLessThan(45);
    const policy = ExampleFiles.text('policy');
    for (const line of ExampleFiles.text('documentQuestions').trim().split('\n')) expect(policy).toContain((JSON.parse(line) as { expected_source: string }).expected_source);
  });
});
