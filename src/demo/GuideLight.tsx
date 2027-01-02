import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { Button } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { DemoData } from './data';
import { GuideTarget } from './GuideTarget';
import type { Guide } from './guides';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const WIDTH = 320;
const EDGE = 12;
const PAD = 6;
const LOOK_MS = 150;

/** Plays one guide: the page is dark, one place is lit, and the visitor clicks it. */
export function GuideLight({ guide, onEnd, onClose }: { guide: Guide; onEnd: () => void; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [lit, setLit] = useState<Box | null>(null);
  const [height, setHeight] = useState(170);
  const box = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const step = guide.steps[index];
  const last = index === guide.steps.length - 1;
  const press = step.target && 'press' in step.target;
  const toPress = press || (step.target && 'look' in step.target && step.target.look.startsWith('[data-go'));
  const next = () => (last ? onEnd() : setIndex(index + 1));
  const go = useRef(next);
  go.current = next;

  useEffect(() => {
    step.before?.();
    // The guides play in the sample project, also after a recorded run.
    if (step.path) void navigate(`${step.path}${step.path.includes('?') ? '&' : '?'}project=${DemoData.PROJECT}`);
  }, [step, navigate]);

  // The page still loads, scrolls and changes: look again until the step ends.
  useLayoutEffect(() => {
    let shown: HTMLElement | null = null;
    const look = () => {
      if (step.until?.()) return go.current();
      const element = step.target ? GuideTarget.find(step.target) : null;
      if (element && element !== shown) element.scrollIntoView({ block: 'center' });
      shown = element;
      // A window is lit as a whole: the visitor reads it before the click.
      const rect = (element?.closest('[role=dialog]') ?? element)?.getBoundingClientRect();
      const found = rect && rect.width > 0 ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null;
      setLit((old) => (JSON.stringify(old) === JSON.stringify(found) ? old : found));
      if (box.current) setHeight(box.current.offsetHeight);
    };
    setLit(null);
    look();
    const timer = window.setInterval(look, LOOK_MS);
    return () => window.clearInterval(timer);
  }, [step]);

  // Only the lit button and the box take clicks: a wrong click cannot leave the story.
  useEffect(() => {
    const guard = (event: Event) => {
      const at = event.target as Node;
      if (box.current?.contains(at)) return;
      const target = step.target && toPress ? GuideTarget.find(step.target) : null;
      if (target?.contains(at)) {
        // The button does its work first.
        if (event.type === 'click') window.setTimeout(() => go.current(), 0);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    const kinds = ['pointerdown', 'mousedown', 'click'];
    kinds.forEach((kind) => document.addEventListener(kind, guard, true));
    return () => kinds.forEach((kind) => document.removeEventListener(kind, guard, true));
  }, [step, toPress]);

  // The keyboard starts at the thing to do.
  const ready = lit !== null;
  useEffect(() => {
    if (toPress && ready && step.target) GuideTarget.find(step.target)?.focus({ preventScroll: true });
    if (!toPress) box.current?.querySelector<HTMLElement>('[data-next]')?.focus({ preventScroll: true });
  }, [step, toPress, ready]);

  const { left, top } = placeOf(lit, height, Boolean(toPress));
  // In the body, as the windows of the app: else a window hides the box.
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[100]">
      {lit ? (
        <span
          key="light"
          aria-hidden
          className="eb-light absolute rounded-xl transition-all duration-300 ease-out motion-reduce:transition-none"
          style={{ left: lit.left - PAD, top: lit.top - PAD, width: lit.width + 2 * PAD, height: lit.height + 2 * PAD }}
        />
      ) : (
        <span key="dark" aria-hidden className="absolute inset-0 bg-[rgba(2,6,23,.72)]" />
      )}
      <section
        ref={box}
        aria-label={guide.title}
        className="pointer-events-auto absolute rounded-xl border border-line-strong bg-pop p-4 shadow-[0_12px_32px_rgba(2,6,23,.35)] transition-all duration-300 ease-out motion-reduce:transition-none"
        style={{ left, top, width: WIDTH, maxWidth: `calc(100vw - ${2 * EDGE}px)` }}
      >
        <div role="status">
          <h2 className="text-[15px] font-semibold text-strong">{step.title}</h2>
          <p className="mt-1 text-sm text-ink-soft">{step.say}</p>
        </div>
        <div className="mt-3.5 flex items-center gap-1.5">
          <span role="img" aria-label={t('Step {0} of {1}', index + 1, guide.steps.length)} className="flex gap-1.5">
            {guide.steps.map((item, at) => (
              <span key={item.title + item.say} className={cn('size-1.5 rounded-full', at === index ? 'bg-primary-500' : 'bg-line-strong')} />
            ))}
          </span>
          <span className="flex-1" />
          {!last && (
            <Button size="sm" variant="ghost" onClick={onClose}>
              {t('Leave')}
            </Button>
          )}
          {!toPress && !step.until && (
            <Button data-next size="sm" variant="primary" onClick={next}>
              {last ? t('Other scenarios') : t('Continue')}
            </Button>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}

/** Where the box stands: under the light, over it, beside it, or at an end of the page; the button of a window is at its foot. */
function placeOf(lit: Box | null, height: number, toPress: boolean): { left: number; top: number } {
  const { clientWidth, clientHeight } = document.documentElement;
  const inside = (value: number, size: number, room: number) => Math.min(Math.max(EDGE, value), Math.max(EDGE, room - size - EDGE));
  if (!lit) return { left: inside((clientWidth - WIDTH) / 2, WIDTH, clientWidth), top: (clientHeight - height) / 2 };
  const gap = PAD + EDGE;
  const middle = inside(lit.left + lit.width / 2 - WIDTH / 2, WIDTH, clientWidth);
  const below = lit.top + lit.height + gap;
  if (below + height <= clientHeight - EDGE) return { left: middle, top: below };
  const above = lit.top - gap - height;
  if (above >= EDGE) return { left: middle, top: above };
  const beside = [lit.left + lit.width + gap, lit.left - gap - WIDTH].find((left) => left >= EDGE && left + WIDTH <= clientWidth - EDGE);
  return { left: beside ?? middle, top: beside === undefined ? (toPress ? EDGE : clientHeight - height - EDGE) : inside(lit.top + lit.height - height, height, clientHeight) };
}
