import { useEffect, useRef, useState } from 'react';
import { cn } from '../lib/utils';
import { Scene, type ScenePiece } from './Scene';

const ROUND_MS = 6500;

/** A moving picture of the help. It plays while it is on the screen, and stands still for who wants less movement. */
export function SceneView({ pieces, large = false }: { pieces: ScenePiece[]; large?: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const [round, setRound] = useState(0);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !box.current) return undefined;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.4 });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return undefined;
    setRound((now) => now + 1);
    const timer = window.setInterval(() => setRound((now) => now + 1), ROUND_MS);
    return () => window.clearInterval(timer);
  }, [seen]);
  const scale = large ? 1.5 : 1;
  return (
    <span ref={box} aria-hidden className={cn('relative block shrink-0 overflow-hidden rounded-xl border border-line bg-canvas/60', large ? 'max-w-full' : 'max-w-[280px]')} style={{ width: (Scene.WIDTH + 16) * scale, height: (Scene.HEIGHT + 16) * scale }}>
      <span key={round} className={cn('absolute top-0 left-0 block origin-top-left', round > 0 && 'eb-art-play')} style={{ width: Scene.WIDTH, height: Scene.HEIGHT, transform: `translate(${8 * scale}px, ${8 * scale}px) scale(${scale})` }}>
        {pieces.map((piece, index) => (
          <Part key={index} piece={piece} />
        ))}
      </span>
    </span>
  );
}

function Part({ piece }: { piece: ScenePiece }) {
  const { x, y, w, h, motion, at, fill, ink, text, edge, align = 'center', from, cursor, mono } = piece;
  const style = {
    left: x,
    top: y,
    width: w,
    height: h,
    background: fill,
    color: ink,
    border: edge && `1px solid ${edge}`,
    animationDelay: `${at}s`,
    '--dx': `${from?.[0] ?? 0}px`,
    '--dy': `${from?.[1] ?? 0}px`,
  } as React.CSSProperties;
  return (
    <span className={cn(`eb-art-${motion}`, 'absolute flex items-center overflow-hidden rounded-[5px] text-[11px] leading-[1.15] font-medium', align === 'center' ? cn('justify-center text-center', text && w > 40 && 'px-0.5') : 'justify-start whitespace-nowrap', mono && 'font-mono')} style={style}>
      {cursor ? (
        <svg viewBox="0 0 16 18" className="size-full">
          <path d="M2 1l11 9-5 .8L11 16l-2.4 1.1L6 11.6 2 15z" fill="#fff" stroke="#0b1220" strokeWidth="1" />
        </svg>
      ) : (
        text
      )}
    </span>
  );
}
