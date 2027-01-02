import { t } from '../i18n';

type Motion = 'in' | 'move' | 'grow' | 'rise' | 'pop' | 'type' | 'go' | 'press';

/** One part of a moving picture, in a box of 264 x 112 px. */
export interface ScenePiece {
  x: number;
  y: number;
  w: number;
  h: number;
  motion: Motion;
  /** Seconds after the start. */
  at: number;
  fill?: string;
  ink?: string;
  text?: string;
  edge?: string;
  align?: 'left' | 'center';
  /** Where a piece that goes comes from. */
  from?: [dx: number, dy: number];
  cursor?: boolean;
  mono?: boolean;
}

const WELL = 'var(--eb-well)';
const INK = 'var(--eb-text)';
const MUTED = 'var(--eb-text-muted)';
const LINE = 'var(--eb-line-strong)';
const AMBER = 'var(--eb-amber)';
const DARK = '#1e1b4b';
const GREEN = '#4ade80';
const RED = '#f87171';
const BLUE = '#60a5fa';
const VIOLET = '#a78bfa';
const PASS = { fill: '#14532d', ink: '#bbf7d0' };
const FAIL = { fill: '#7f1d1d', ink: '#fecaca' };

export type Verdict = 'PASS' | 'FAIL' | 'NOT ENOUGH DATA';
export type Node = [name: string, colour: 'blue' | 'amber' | 'violet'];

const NODE = { blue: BLUE, amber: '#f59e0b', violet: VIOLET };

/** The moving pictures of the help: small scenes with the real names of the app. */
export class Scene {
  static readonly WIDTH = 264;
  static readonly HEIGHT = 112;

  private static label(x: number, y: number, text: string, at = 0, w = 76, ink = MUTED): ScenePiece {
    return { x, y, w, h: 18, motion: 'in', at, text, ink, align: 'left' };
  }

  private static button(text: string, x: number, y: number, at: number): ScenePiece[] {
    const w = Math.min(Scene.WIDTH - 8, Math.max(64, text.length * 6.4 + 22));
    const left = Math.max(4, Math.min(x, Scene.WIDTH - w - 4));
    return [
      { x: left, y, w, h: 24, motion: 'press', at: at + 0.8, fill: AMBER, ink: DARK, text },
      { x: left + w - 20, y: y + 12, w: 16, h: 18, motion: 'go', at, from: [54, 34], cursor: true },
    ];
  }

  private static badge(verdict: Verdict, x: number, y: number, at: number): ScenePiece {
    const look = verdict === 'PASS' ? PASS : verdict === 'FAIL' ? FAIL : { fill: LINE, ink: INK };
    return { x, y, w: verdict.length * 7 + 18, h: 24, motion: 'pop', at, text: verdict, ...look };
  }

  /** Fields that fill themselves, then a click. */
  static form(fields: [label: string, value: string][], button: string): ScenePiece[] {
    return [
      ...fields.flatMap(([label, value], index): ScenePiece[] => [
        Scene.label(4, 4 + index * 25, label, 0, 86),
        { x: 94, y: 3 + index * 25, w: 166, h: 20, motion: 'in', at: 0, fill: WELL, edge: LINE },
        { x: 100, y: 3 + index * 25, w: 156, h: 20, motion: 'type', at: 0.4 + index * 0.7, text: value, ink: INK, align: 'left' },
      ]),
      ...Scene.button(button, Scene.WIDTH, 82, 0.5 + fields.length * 0.7),
    ];
  }

  /** One button after another. */
  static press(...names: string[]): ScenePiece[] {
    const gap = names.length > 2 ? 34 : 44;
    const top = (Scene.HEIGHT - gap * names.length) / 2 + 4;
    return names.flatMap((name, index) => Scene.button(name, 20 + index * 34, top + index * gap, 0.2 + index * 1.3));
  }

  /** Text that somebody writes. */
  static write(...lines: string[]): ScenePiece[] {
    return [
      { x: 4, y: 4, w: 256, h: 104, motion: 'in', at: 0, fill: WELL, edge: LINE },
      ...lines.map((text, index): ScenePiece => ({ x: 14, y: 12 + index * 22, w: 238, h: 18, motion: 'type', at: 0.4 + index * 0.8, text, ink: /^\{|\{/.test(text) ? 'var(--eb-link)' : INK, align: 'left', mono: true })),
    ];
  }

  /** The steps of an agent, one after another. What each one gives comes under it. */
  static flow(nodes: Node[], given: string[] = [], bad = -1): ScenePiece[] {
    const gap = 18;
    const w = (Scene.WIDTH - 8 - gap * (nodes.length - 1)) / nodes.length;
    return nodes.flatMap(([name, colour], index): ScenePiece[] => {
      const x = 4 + index * (w + gap);
      const at = index * 0.9;
      const wrong = index === bad;
      return [
        { x, y: 22, w, h: 34, motion: 'pop', at, fill: 'var(--eb-raised)', edge: wrong ? RED : NODE[colour], text: name, ink: INK },
        ...(index < nodes.length - 1 ? [{ x: x + w + 2, y: 38, w: gap - 4, h: 3, motion: 'grow', at: at + 0.5, fill: NODE[colour] } satisfies ScenePiece] : []),
        ...(given[index] ? [{ x, y: 68, w, h: 24, motion: 'in', at: at + 0.4, text: given[index], ...(wrong ? FAIL : { fill: WELL, ink: INK }) } satisfies ScenePiece] : []),
      ];
    });
  }

  /** A question and its answer. */
  static ask(question: string, answer: string, good = true, note = ''): ScenePiece[] {
    return [
      { x: 4, y: 12, w: 190, h: 30, motion: 'in', at: 0.1, fill: '#1e3a5f', ink: '#dbeafe', text: question },
      { x: 70, y: 58, w: 190, h: 30, motion: 'in', at: 1.3, text: answer, ...(good ? PASS : FAIL) },
      ...(note ? [Scene.label(4, 64, note, 1.8, 62)] : []),
    ];
  }

  /** One square for each question; then the verdict. */
  static gate(verdict: Verdict, wrong: number, rows = 40): ScenePiece[] {
    const bad = new Set(Array.from({ length: wrong }, (_, index) => Math.floor(((index + 0.5) * rows) / wrong)));
    return [
      ...Array.from({ length: rows }, (_, index): ScenePiece => ({
        x: 4 + (index % 10) * 15,
        y: 24 + Math.floor(index / 10) * 15,
        w: 12,
        h: 12,
        motion: 'pop',
        at: index * 0.045,
        fill: bad.has(index) ? RED : GREEN,
      })),
      Scene.badge(verdict, verdict === 'NOT ENOUGH DATA' ? 104 : 176, verdict === 'NOT ENOUGH DATA' ? 76 : 42, rows * 0.045 + 0.4),
    ];
  }

  /** A version goes from one place to the next. */
  static stages(version: string, from: 0 | 1, to: 1 | 2, by = ''): ScenePiece[] {
    const names = ['dev', t('candidate'), t('production')];
    const step = 89;
    return [
      ...names.map((name, index): ScenePiece => ({ x: 4 + index * step, y: 34, w: 78, h: 44, motion: 'in', at: 0, fill: WELL, edge: index === to ? GREEN : LINE })),
      ...names.map((name, index) => Scene.label(4 + index * step, 12, name, 0, 82)),
      { x: 20 + to * step, y: 43, w: 46, h: 26, motion: 'go', at: 0.7, from: [-(to - from) * step, 0], text: version, mono: true, ...PASS },
      ...(by ? [Scene.label(4, 88, by, 1.6, 250)] : []),
    ];
  }

  /** A file becomes the rows of a table. */
  static rows(file: string, cells: [string, string, good?: boolean][]): ScenePiece[] {
    return [
      { x: 4, y: 40, w: 84, h: 30, motion: 'in', at: 0, fill: '#1e3a5f', ink: '#dbeafe', text: file },
      { x: 92, y: 54, w: 14, h: 3, motion: 'grow', at: 0.5, fill: BLUE },
      ...cells.flatMap(([first, second, good = true], index): ScenePiece[] => [
        { x: 112, y: 8 + index * 26, w: 88, h: 21, motion: 'move', at: 0.8 + index * 0.4, fill: WELL, edge: LINE, text: first, ink: INK },
        ...(second ? [{ x: 204, y: 8 + index * 26, w: 56, h: 21, motion: 'move', at: 1 + index * 0.4, text: second, ...(good ? PASS : FAIL) } satisfies ScenePiece] : []),
      ]),
    ];
  }

  /** Bars side by side; a red line is the limit. */
  static bars(items: [name: string, size: number, good: boolean, value: string][], limit?: number): ScenePiece[] {
    const top = (Scene.HEIGHT - items.length * 30) / 2;
    return [
      ...items.flatMap(([name, size, good, value], index): ScenePiece[] => [
        Scene.label(4, top + index * 30 + 4, name, index * 0.3, 74, INK),
        { x: 82, y: top + index * 30 + 6, w: 132 * size, h: 14, motion: 'grow', at: 0.3 + index * 0.4, fill: good ? GREEN : RED },
        Scene.label(220, top + index * 30 + 4, value, 0.8 + index * 0.4, 42),
      ]),
      ...(limit === undefined ? [] : [{ x: 82 + 132 * limit, y: top, w: 2, h: items.length * 30, motion: 'rise', at: 0.1, fill: RED } satisfies ScenePiece]),
    ];
  }

  /** People write to each other. */
  static talk(...lines: [who: string, text: string, right?: boolean][]): ScenePiece[] {
    return lines.flatMap(([who, text, right], index): ScenePiece[] => {
      const y = 8 + index * 52;
      return [
        { x: right ? 234 : 4, y, w: 26, h: 26, motion: 'pop', at: index * 1.3, fill: right ? VIOLET : BLUE, ink: '#0b1220', text: who },
        { x: right ? 50 : 38, y, w: 176, h: 38, motion: 'in', at: index * 1.3 + 0.3, fill: WELL, edge: LINE, ink: INK, text },
      ];
    });
  }

  /** A document in pieces; the question finds one. */
  static pieces(question: string, pick: number, small = false): ScenePiece[] {
    const count = small ? 5 : 3;
    const h = small ? 16 : 28;
    return [
      { x: 4, y: 38, w: 92, h: 32, motion: 'in', at: 0, fill: '#1e3a5f', ink: '#dbeafe', text: question },
      ...Array.from({ length: count }, (_, index): ScenePiece => ({ x: 130, y: 6 + index * (h + 5), w: 130, h, motion: 'in', at: 0.3 + index * 0.15, fill: WELL, edge: LINE })),
      { x: 100, y: 53, w: 26, h: 3, motion: 'grow', at: 1.3, fill: AMBER },
      { x: 130, y: 6 + pick * (h + 5), w: 130, h, motion: 'pop', at: 1.6, fill: AMBER },
      ...Array.from({ length: count }, (_, index): ScenePiece => ({ x: 138, y: 6 + index * (h + 5) + h / 2 - 2, w: index === pick ? 108 : 84, h: 4, motion: 'grow', at: index === pick ? 1.8 : 0.5 + index * 0.15, fill: index === pick ? DARK : MUTED })),
    ];
  }

  /** What you say and what the judge says, answer by answer. */
  static judge(you: string, other: string): ScenePiece[] {
    const mine = [1, 1, 0, 1, 0, 1, 1, 0];
    const theirs = [1, 1, 0, 1, 1, 1, 1, 0];
    const mark = (good: number, index: number, y: number, at: number): ScenePiece => ({ x: 62 + index * 25, y, w: 20, h: 20, motion: 'pop', at, text: good ? '✓' : '✗', ...(good ? PASS : FAIL) });
    return [
      Scene.label(4, 21, you, 0, 56, INK),
      Scene.label(4, 53, other, 1.3, 56, INK),
      ...mine.map((good, index) => mark(good, index, 20, index * 0.13)),
      ...theirs.map((good, index) => mark(good, index, 52, 1.5 + index * 0.13)),
      { x: 62 + 4 * 25 - 4, y: 16, w: 28, h: 60, motion: 'pop', at: 2.9, edge: AMBER },
      Scene.label(62, 86, '7 / 8', 3.1, 90, INK),
    ];
  }

  /** Versions in a row; one of them is live. */
  static versions(names: string[], live: number, before: number): ScenePiece[] {
    const step = 256 / names.length;
    return [
      ...names.map((name, index): ScenePiece => ({ x: 8 + index * step, y: 26, w: step - 14, h: 36, motion: 'in', at: index * 0.25, fill: WELL, edge: LINE, text: name, ink: INK, mono: true })),
      { x: 8 + live * step, y: 72, w: step - 14, h: 22, motion: 'go', at: 1.2, from: [(before - live) * step, 0], text: t('live'), ...PASS },
    ];
  }

  /** What leaves this computer, and what the gateway stops. */
  static way(open: boolean, name: string): ScenePiece[] {
    return [
      { x: 4, y: 34, w: 82, h: 42, motion: 'in', at: 0, fill: WELL, edge: GREEN, text: t('This computer'), ink: INK },
      { x: 90, y: 54, w: open ? 84 : 36, h: 3, motion: 'grow', at: 0.6, fill: open ? GREEN : RED },
      { x: 128, y: 20, w: 8, h: 70, motion: 'in', at: 0.2, fill: open ? LINE : RED },
      { x: 178, y: 34, w: 82, h: 42, motion: open ? 'pop' : 'in', at: open ? 1.2 : 0, fill: WELL, edge: open ? GREEN : LINE, text: name, ink: open ? INK : MUTED },
      { x: 120, y: 43, w: 24, h: 24, motion: 'pop', at: 1, text: open ? '✓' : '✗', ...(open ? PASS : FAIL) },
    ];
  }

  /** Something that becomes less until it is empty. */
  static meter(name: string, parts: number, left: number): ScenePiece[] {
    const w = 256 / parts;
    return [
      Scene.label(4, 16, name, 0, 250, INK),
      ...Array.from({ length: parts }, (_, index): ScenePiece => ({ x: 4 + index * w, y: 42, w: w - 4, h: 26, motion: 'rise', at: (parts - index) * 0.18, fill: index < left ? GREEN : LINE })),
      Scene.label(4, 82, t('{0} left', `${Math.round((left / parts) * 100)}%`), parts * 0.18 + 0.3, 250),
    ];
  }

  /** A list whose points are done one after another. */
  static done(...points: string[]): ScenePiece[] {
    const gap = Math.min(30, 104 / points.length);
    return points.flatMap((point, index): ScenePiece[] => [
      { x: 8, y: 6 + index * gap, w: 20, h: 20, motion: 'pop', at: 0.3 + index * 0.6, text: '✓', ...PASS },
      Scene.label(38, 7 + index * gap, point, index * 0.15, 220, INK),
    ]);
  }

  /** Two values that fit or do not fit. */
  static match(left: string, right: string, good: boolean): ScenePiece[] {
    return [
      { x: 8, y: 38, w: 96, h: 34, motion: 'in', at: 0, fill: WELL, edge: LINE, text: left, ink: INK, mono: true },
      { x: 158, y: 38, w: 96, h: 34, motion: 'in', at: 0.5, fill: WELL, edge: LINE, text: right, ink: INK, mono: true },
      { x: 118, y: 42, w: 26, h: 26, motion: 'pop', at: 1.2, text: good ? '✓' : '✗', ...(good ? PASS : FAIL) },
    ];
  }
}
