// PROTOTYPE ONLY. A copy of the game wiring in components/Game.tsx so every
// variant plays the real engine. Nothing in production imports this file.
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { addSlot, canDispatch, dispatch, newGame, step, stuckSlots, type GameState } from '../../game/engine';
import { buildLevel, levelConfig, type Level } from '../../game/levels';
import { sfx } from '../../audio';
import type { BoardHandle } from '../../components/BoardCanvas';

const TICK_MS = 70;
const PARTICLE_MS = 380;

type Action =
  | { type: 'tick' }
  | { type: 'tap'; column: number }
  | { type: 'slot' }
  | { type: 'reset'; level: Level }
  | { type: 'force'; status: 'won' | 'lost' };

function reducer(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'tick':
      return step(s);
    case 'tap':
      return dispatch(s, a.column);
    case 'slot':
      return addSlot(s);
    case 'reset':
      return newGame(a.level.board, a.level.columns, a.level.config.slots);
    case 'force':
      return { ...s, status: a.status };
  }
}

interface Particle {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  size: number;
  color: string;
  t0: number;
}

export interface SessionOptions {
  /** Height of the crumb's arc in px. 0 = straight line. */
  arc?: number;
  /** Quantize particle motion into this many steps (pixel-y motion). 0 = smooth. */
  steps?: number;
  /** Preview an end state without playing the level (?end=won|lost). */
  forceEnd?: 'won' | 'lost' | null;
}

export function useGameSession(levelNumber: number, opts: SessionOptions = {}) {
  const level = useMemo(() => buildLevel(levelConfig(levelNumber)), [levelNumber]);
  const [state, send] = useReducer(reducer, level, (l) => newGame(l.board, l.columns, l.config.slots));
  const [shake, setShake] = useState<number | null>(null);
  const boardRef = useRef<BoardHandle>(null);
  const slotRefs = useRef<(HTMLElement | null)[]>([]);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    send({ type: 'reset', level });
    if (opts.forceEnd) send({ type: 'force', status: opts.forceEnd });
  }, [level]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = state.status === 'playing' && state.slots.some(Boolean);
  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => send({ type: 'tick' }), TICK_MS);
    return () => clearInterval(id);
  }, [busy]);

  useEffect(() => {
    if (state.lastBites.length) {
      if (state.tick % 2 === 0) sfx.bite();
      const now = performance.now();
      for (const [cell, slot] of state.lastBites) {
        const from = boardRef.current?.cellCenter(cell);
        const el = slotRefs.current[slot];
        if (!from || !el) continue;
        const r = el.getBoundingClientRect();
        particles.current.push({
          x0: from.x,
          y0: from.y,
          x1: r.left + r.width / 2,
          y1: r.top + r.height / 2,
          size: Math.max(4, from.size * 0.8),
          color: level.palette[level.board.cells[cell]],
          t0: now,
        });
      }
    }
    if (state.lastFull.length) sfx.full();
  }, [state.tick]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (state.status === 'won' && !opts.forceEnd) sfx.win();
    else if (state.status === 'lost' && !opts.forceEnd) sfx.lose();
  }, [state.status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let raf = 0;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const draw = () => {
      const c = fxRef.current;
      if (c) {
        const dpr = window.devicePixelRatio || 1;
        const W = window.innerWidth;
        const H = window.innerHeight;
        if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
          c.width = Math.round(W * dpr);
          c.height = Math.round(H * dpr);
        }
        const ctx = c.getContext('2d')!;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        const now = performance.now();
        particles.current = reduce.matches ? [] : particles.current.filter((p) => now - p.t0 < PARTICLE_MS);
        const { arc = 40, steps = 0 } = optsRef.current;
        for (const p of particles.current) {
          let t = (now - p.t0) / PARTICLE_MS;
          if (steps) t = Math.floor(t * steps) / steps;
          const e = t * t * (3 - 2 * t);
          const x = p.x0 + (p.x1 - p.x0) * e;
          const y = p.y0 + (p.y1 - p.y0) * e - Math.sin(t * Math.PI) * arc;
          const s = p.size * (1 - t * 0.6);
          ctx.fillStyle = p.color;
          ctx.fillRect(x - s / 2, y - s / 2, s, s);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const stuck = stuckSlots(state);
  const total = level.board.cells.filter((c) => c >= 0).length;
  const remaining = state.status === 'won' ? 0 : state.board.cells.filter((c) => c >= 0).length;
  const eaten = total - remaining;
  const waiting = state.columns.reduce((a, c) => a + c.length, 0);

  const tap = (c: number) => {
    if (canDispatch(state, c)) {
      sfx.tap();
      send({ type: 'tap', column: c });
    } else if (state.status === 'playing') {
      sfx.nope();
      setShake(c);
      setTimeout(() => setShake(null), 300);
    }
  };

  return {
    level,
    state,
    stuck,
    total,
    eaten,
    progress: total ? eaten / total : 0,
    waiting,
    shake,
    boardRef,
    slotRefs,
    fxRef,
    tap,
    canTap: (c: number) => canDispatch(state, c),
    reset: () => send({ type: 'reset', level }),
    addSlot: () => {
      sfx.tap();
      send({ type: 'slot' });
    },
  };
}

export type Session = ReturnType<typeof useGameSession>;

export interface VariantProps {
  levelNumber: number;
  forceEnd: 'won' | 'lost' | null;
  onExit(): void;
  onNext(): void;
}
