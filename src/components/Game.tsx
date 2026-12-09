import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { canDispatch, dispatch, newGame, step, stuckSlots, type GameState } from '../game/engine';
import { buildLevel, levelConfig, type Level } from '../game/levels';
import { sfx } from '../audio';
import { BoardCanvas, type BoardHandle } from './BoardCanvas';
import { NibblerView } from './NibblerView';
import { SpriteThumb } from './SpriteThumb';

const TICK_MS = 70;
const VISIBLE_PER_COLUMN = 4;

export const KIND_LABEL = { classic: '', snack: 'Snack', feast: 'Feast', mystery: 'Mystery' } as const;

type Action = { type: 'tick' } | { type: 'tap'; column: number } | { type: 'reset'; level: Level };

function reducer(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'tick':
      return step(s);
    case 'tap':
      return dispatch(s, a.column);
    case 'reset':
      return newGame(a.level.board, a.level.columns, a.level.config.slots);
  }
}

interface Props {
  levelNumber: number;
  onExit(): void;
  onHome(): void;
  onWin(n: number): void;
  onNext(): void;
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

export function Game({ levelNumber, onExit, onHome, onWin, onNext }: Props) {
  const level = useMemo(() => buildLevel(levelConfig(levelNumber)), [levelNumber]);
  const [state, send] = useReducer(reducer, level, (l) => newGame(l.board, l.columns, l.config.slots));
  const [shake, setShake] = useState<number | null>(null);
  const boardRef = useRef<BoardHandle>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);

  useEffect(() => send({ type: 'reset', level }), [level]);

  const busy = state.status === 'playing' && state.slots.some(Boolean);
  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => send({ type: 'tick' }), TICK_MS);
    return () => clearInterval(id);
  }, [busy]);

  // Sounds + flying crumbs for every bite.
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
    if (state.status === 'won') {
      sfx.win();
      onWin(levelNumber);
    } else if (state.status === 'lost') sfx.lose();
  }, [state.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Particle overlay loop.
  useEffect(() => {
    let raf = 0;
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
        particles.current = particles.current.filter((p) => now - p.t0 < 380);
        for (const p of particles.current) {
          const t = (now - p.t0) / 380;
          const e = t * t * (3 - 2 * t);
          const x = p.x0 + (p.x1 - p.x0) * e;
          const y = p.y0 + (p.y1 - p.y0) * e - Math.sin(t * Math.PI) * 40;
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
  const remaining = state.board.cells.filter((c) => c >= 0).length;
  const total = level.board.cells.filter((c) => c >= 0).length;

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

  return (
    <div className="game">
      <header className="topbar">
        <button className="icon-btn" onClick={onExit} aria-label="Back to levels">
          ‹
        </button>
        <div className="topbar__title">
          <strong>Level {levelNumber}</strong>
          <span>
            {level.config.sprite.name}
            {level.config.kind !== 'classic' && <em className={`tag tag--${level.config.kind}`}>{KIND_LABEL[level.config.kind]}</em>}
          </span>
        </div>
        <button className="icon-btn" onClick={() => send({ type: 'reset', level })} aria-label="Restart level">
          ↻
        </button>
      </header>

      <div className="progress" aria-label={`${total - remaining} of ${total} eaten`}>
        <div className="progress__bar" style={{ width: `${((total - remaining) / total) * 100}%` }} />
      </div>

      <div className="board-wrap">
        <BoardCanvas ref={boardRef} board={state.board} original={level.board.cells} palette={level.palette} />
      </div>

      <div className="slots" style={{ ['--n' as string]: state.slots.length }}>
        {state.slots.map((n, k) => (
          <div key={k} className={`slot ${n ? 'slot--busy' : ''}`} ref={(el) => (slotRefs.current[k] = el)}>
            {n && (
              <NibblerView
                key={n.id}
                color={level.palette[n.color]}
                left={n.appetite - n.eaten}
                mood={stuck[k] ? 'sleepy' : 'eating'}
              />
            )}
          </div>
        ))}
      </div>

      <div className="columns">
        {state.columns.map((col, c) => (
          <button
            key={c}
            className={`column ${shake === c ? 'column--shake' : ''} ${col.length === 0 ? 'column--empty' : ''}`}
            onClick={() => tap(c)}
            disabled={col.length === 0}
            aria-label={col.length ? `Send Nibbler from column ${c + 1}` : `Column ${c + 1} empty`}
          >
            {col.slice(0, VISIBLE_PER_COLUMN).map((n, i) => (
              <div key={n.id} className="column__item" style={{ ['--i' as string]: i }}>
                {level.config.mystery && i > 0 ? (
                  <NibblerView color="#6e5a86" left="?" mood="sleepy" size={40} />
                ) : (
                  <NibblerView color={level.palette[n.color]} left={n.appetite} size={i === 0 ? 56 : 40} />
                )}
              </div>
            ))}
            {col.length > VISIBLE_PER_COLUMN && <div className="column__more">+{col.length - VISIBLE_PER_COLUMN}</div>}
          </button>
        ))}
      </div>

      {state.status !== 'playing' && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="card">
            {state.status === 'won' ? (
              <>
                <SpriteThumb sprite={level.config.sprite} size={120} />
                <h2>Delicious!</h2>
                <p>The {level.config.sprite.name.toLowerCase()} has been nibbled clean.</p>
                <button className="btn btn--primary" onClick={onNext}>
                  Next level
                </button>
                <button className="btn" onClick={onExit}>
                  Levels
                </button>
                <button className="btn" onClick={onHome}>
                  Home
                </button>
              </>
            ) : (
              <>
                <h2>Jammed!</h2>
                <p>Every slot is full and nobody can reach their food.</p>
                <button className="btn btn--primary" onClick={() => send({ type: 'reset', level })}>
                  Try again
                </button>
                <button className="btn" onClick={onExit}>
                  Levels
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <canvas ref={fxRef} className="fx" aria-hidden="true" />
    </div>
  );
}
