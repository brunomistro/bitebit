// PROTOTYPE HARNESS: game screen redesign. Served only by the dev server at
// /prototypes/game-screen.html. Nothing in production imports from this folder.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import type { VariantProps } from './useGameSession';
import { Tactile } from './Tactile';
import { Arcade } from './Arcade';
import { Focus } from './Focus';
import './picker.css';

const VARIANTS: { name: string; C: ComponentType<VariantProps> }[] = [
  { name: 'Tactile', C: Tactile },
  { name: 'Arcade', C: Arcade },
  { name: 'Focus', C: Focus },
];

function readParams() {
  const p = new URLSearchParams(location.search);
  const v = parseInt(p.get('v') ?? '', 10);
  const level = parseInt(p.get('level') ?? '', 10);
  const end = p.get('end');
  return {
    v: v >= 1 && v <= VARIANTS.length ? v - 1 : 0,
    level: level >= 1 ? level : 6,
    end: end === 'won' || end === 'lost' ? end : null,
  } as const;
}

function writeParam(key: string, value: string | null) {
  const url = new URL(location.href);
  if (value === null) url.searchParams.delete(key);
  else url.searchParams.set(key, value);
  history.replaceState(null, '', url);
}

export function Harness() {
  const initial = useRef(readParams()).current;
  const [current, setCurrent] = useState(initial.v);
  const [level, setLevel] = useState(initial.level);
  const [end, setEnd] = useState<'won' | 'lost' | null>(initial.end);
  const [mountKey, setMountKey] = useState(0);
  const [ready, setReady] = useState(false);
  const pickerRef = useRef<HTMLElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const moveHighlight = useCallback(() => {
    const el = itemRefs.current[current];
    const hl = highlightRef.current;
    if (!el || !hl) return;
    hl.style.width = el.offsetWidth + 'px';
    hl.style.transform = `translateX(${el.offsetLeft}px)`;
  }, [current]);

  useLayoutEffect(moveHighlight, [moveHighlight]);

  useEffect(() => {
    window.addEventListener('resize', moveHighlight);
    return () => window.removeEventListener('resize', moveHighlight);
  }, [moveHighlight]);

  // Enable the slide only after first paint, so load doesn't animate.
  useEffect(() => {
    let b = 0;
    const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => setReady(true))));
    return () => {
      cancelAnimationFrame(a);
      cancelAnimationFrame(b);
    };
  }, []);

  const setActive = useCallback((i: number) => {
    if (i < 0 || i >= VARIANTS.length) return;
    setCurrent(i);
    writeParam('v', String(i + 1));
    setMountKey((k) => k + 1); // re-mount so entrance animations re-run
  }, []);

  const replay = useCallback(() => setMountKey((k) => k + 1), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= VARIANTS.length) setActive(num - 1);
      else if (e.key === 'ArrowRight') setActive((current + 1) % VARIANTS.length);
      else if (e.key === 'ArrowLeft') setActive((current - 1 + VARIANTS.length) % VARIANTS.length);
      else if (e.key === 'r' || e.key === 'R') replay();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [current, setActive, replay]);

  const { C } = VARIANTS[current];

  return (
    <>
      <div className="proto-stage" style={{ ['--proto-top' as string]: '64px' }}>
        <C
          key={`${current}-${level}-${mountKey}`}
          levelNumber={level}
          forceEnd={end}
          onExit={() => {
            location.href = new URL('../', location.href).href;
          }}
          onNext={() => {
            setEnd(null);
            writeParam('end', null);
            writeParam('level', String(level + 1));
            setLevel(level + 1);
          }}
        />
      </div>

      <nav className="proto-picker" aria-label="Prototype variants" data-position="top" data-ready={ready ? '' : undefined} ref={pickerRef}>
        <span className="proto-picker-highlight" aria-hidden="true" ref={highlightRef} />
        {VARIANTS.map((v, i) => (
          <button
            key={v.name}
            ref={(el) => (itemRefs.current[i] = el)}
            className="proto-picker-item"
            data-active={i === current ? '' : undefined}
            aria-current={i === current ? 'true' : undefined}
            onClick={() => setActive(i)}
          >
            {v.name}
          </button>
        ))}
        <span className="proto-picker-divider" aria-hidden="true" />
        <button className="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)" onClick={replay}>
          ↻
        </button>
      </nav>
    </>
  );
}
