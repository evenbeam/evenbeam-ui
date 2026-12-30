import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { api } from '../api/client';
import type { Me } from '../api/types';
import { ME_KEY, useMe } from '../auth/session';
import { Button } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { MenuTour, type TourStop } from './MenuTour';

/** In the order of the work: agent, questions, a try, the proof, live. The last stop is the first action. */
const STOPS: TourStop[] = [
  { target: 'menu', title: t('Menu'), text: t('Every page is here.') },
  { target: '/agents', title: t('Agents'), text: t('An agent is a model and a prompt.') },
  { target: '/datasets', title: t('Data'), text: t('Your questions, with the answers you expect.') },
  { target: '/studio/flow', title: t('Build'), text: t('Try a change before you make a version.') },
  { target: '/gates', title: t('Gates'), text: t('Does the version pass your questions?') },
  { target: '/fleet', title: t('Fleet'), text: t('What is live, and what waits for you.') },
  { target: 'register', title: t('Start here'), text: t('Register your first agent.') },
];
const WIDTH = 288;
const EDGE = 12;
/** The space between the element and its light. */
const PAD = 6;

/** Opens the tour one time for a new user; the account keeps that it opened. */
export function TourOverlay() {
  const isNew = useMe().data?.tour_seen === false;
  const open = useSyncExternalStore(MenuTour.subscribe, MenuTour.isOpen, () => false);
  const queryClient = useQueryClient();
  const { mutate: seen } = useMutation({
    mutationFn: async () => void (await api.POST('/api/v1/me/tour-seen')),
    onSuccess: () => queryClient.setQueryData<Me | null>(ME_KEY, (me) => me && { ...me, tour_seen: true }),
  });
  useEffect(() => {
    if (isNew) MenuTour.set(true);
  }, [isNew]);
  useEffect(() => () => MenuTour.set(false), []);
  return open ? <Light onShown={() => isNew && seen()} /> : null;
}

/** The dark page with one lit element, its line and the way on. */
function Light({ onShown }: { onShown: () => void }) {
  const [stops, setStops] = useState<TourStop[]>([]);
  const [target, setTarget] = useState<string | null>(null);
  const [box, setBox] = useState<DOMRect | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const index = Math.max(0, stops.findIndex((stop) => stop.target === target));
  const stop = stops[index];
  const last = index === stops.length - 1;

  useLayoutEffect(() => {
    // The page still loads when the tour opens: look again until it is closed.
    const look = () => {
      const visible = MenuTour.visible(STOPS);
      setStops((old) => (old.map((item) => item.target).join() === visible.map((item) => item.target).join() ? old : visible));
      const at = visible.find((item) => item.target === target) ?? visible[0];
      const rect = at ? MenuTour.element(at)!.getBoundingClientRect() : null;
      setBox((old) => (old && rect && old.x === rect.x && old.y === rect.y && old.width === rect.width && old.height === rect.height ? old : rect));
    };
    look();
    const timer = window.setInterval(look, 200);
    window.addEventListener('resize', look);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', look);
    };
  }, [target]);
  // Only a tour that is on the screen counts as seen.
  const shown = Boolean(stop && box);
  const tell = useRef(onShown);
  tell.current = onShown;
  useEffect(() => {
    if (shown) tell.current();
  }, [shown]);
  useEffect(() => next.current?.focus(), [stop]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') MenuTour.set(false);
      if (event.key !== 'Tab') return;
      // The page behind is dark: the focus stays in the box.
      const buttons = [...(dialog.current?.querySelectorAll('button') ?? [])];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      event.preventDefault();
      buttons[(at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);

  if (!stop || !box) return null;
  const go = () => {
    if (!last) return setTarget(stops[index + 1].target);
    MenuTour.set(false);
    // The last stop is the first action itself, not only a word about it.
    if (stop.target === 'register') MenuTour.element(stop)?.click();
  };
  const left = Math.min(Math.max(EDGE, box.x + box.width / 2 - WIDTH / 2), Math.max(EDGE, document.documentElement.clientWidth - WIDTH - EDGE));

  return (
    <div className="fixed inset-0 z-[100]">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={go}
        className="eb-light absolute rounded-xl transition-all duration-300 ease-out motion-reduce:transition-none"
        style={{ left: box.x - PAD, top: box.y - PAD, width: box.width + 2 * PAD, height: box.height + 2 * PAD }}
      />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        className="absolute rounded-xl border border-line-strong bg-pop p-4 shadow-[0_12px_32px_rgba(2,6,23,.35)] transition-all duration-300 ease-out motion-reduce:transition-none"
        style={{ left, top: box.bottom + PAD + EDGE, width: WIDTH }}
      >
        <h2 id="tour-title" className="text-[15px] font-semibold text-strong">
          {stop.title}
        </h2>
        <p id="tour-text" className="mt-1 text-sm text-ink-soft">
          {stop.text}
        </p>
        <div className="mt-3.5 flex items-center gap-1.5">
          {stops.map((item, at) => (
            <span key={item.target} aria-hidden className={cn('size-1.5 rounded-full', at === index ? 'bg-primary-500' : 'bg-line-strong')} />
          ))}
          <span className="flex-1" />
          {!last && (
            <Button size="sm" variant="ghost" onClick={() => MenuTour.set(false)}>
              {t('Skip')}
            </Button>
          )}
          <Button ref={next} size="sm" variant="primary" onClick={go}>
            {!last ? t('Continue') : stop.target === 'register' ? t('Register agent') : t('Close')}
          </Button>
        </div>
      </div>
    </div>
  );
}
