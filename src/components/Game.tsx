import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { canDispatch, dispatch, newGame, step, stuckSlots, type GameState } from '../game/engine';
import { SPECIALS, buildLevel, levelConfig, specialOf, type Level } from '../game/levels';
import { sfx } from '../audio';
import { buzz } from '../haptics';
import { BoardCanvas, type BoardHandle } from './BoardCanvas';
import { NibblerView } from './NibblerView';
import { SpriteThumb } from './SpriteThumb';
import { BackIcon, RestartIcon } from './Icons';
import { SPECIAL_INFO, badgeOf, queueTiles } from './Specials';
import { devLevel, devLevelNumber } from '../dev/fixtures';

const TICK_MS = 70;
const PARTICLE_MS = 380;
const PARTICLE_ARC = 24;
/** Nibblers stacked in each queue column; the rest collapse into "+N". */
const VISIBLE_PER_COLUMN = 3;
const RING_R = 19;
const RING_C = 2 * Math.PI * RING_R;
/** Neutral body color for the sleepy critter on the Jammed sheet. */
const JAM_COLOR = '#a1a4a2';
/** Body color of a hidden Nibbler on Mystery levels: a muted silhouette in every palette. */
const HIDDEN_COLOR = 'var(--nib-hidden)';
/** Matches .scrim--closing in styles.css. */
const SHEET_EXIT_MS = 200;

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

export function Game({ levelNumber: requested, onExit, onHome, onWin, onNext }: Props) {
  const levelNumber = devLevelNumber() ?? requested;
  const level = useMemo(() => devLevel() ?? buildLevel(levelConfig(levelNumber)), [levelNumber]);
  const [state, send] = useReducer(reducer, level, (l) => newGame(l.board, l.columns, l.config.slots));
  const [shake, setShake] = useState<number | null>(null);
  const shakeTimer = useRef(0);
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef(0);
  useEffect(
    () => () => {
      clearTimeout(closeTimer.current);
      clearTimeout(shakeTimer.current);
    },
    [],
  );
  const boardRef = useRef<BoardHandle>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const wakeFx = useRef<() => void>(() => {});

  const busy = state.status === 'playing' && state.slots.some(Boolean);
  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => send({ type: 'tick' }), TICK_MS);
    return () => clearInterval(id);
  }, [busy]);

  // Sounds, a little buzz and flying crumbs for every bite.
  const lastBiteSfx = useRef(-Infinity);
  useEffect(() => {
    if (state.lastBites.length) {
      const now = performance.now();
      // Every other tick's worth of time, not tick parity, so a lone bite on an odd tick still sounds.
      if (now - lastBiteSfx.current >= TICK_MS * 2 - 10) {
        lastBiteSfx.current = now;
        sfx.bite();
      }
      buzz();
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
      wakeFx.current();
    }
    if (state.lastFull.length) sfx.full();
  }, [state.tick]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (state.status === 'won') {
      sfx.win();
      // A dev fixture (?data=worst|one) plays as level 1000 etc.; never let it touch saved progress.
      if (devLevelNumber() === null) onWin(levelNumber);
    } else if (state.status === 'lost') sfx.lose();
  }, [state.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Particle overlay loop.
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
        for (const p of particles.current) {
          const t = (now - p.t0) / PARTICLE_MS;
          const e = t * t * (3 - 2 * t);
          const x = p.x0 + (p.x1 - p.x0) * e;
          const y = p.y0 + (p.y1 - p.y0) * e - Math.sin(t * Math.PI) * PARTICLE_ARC;
          const s = p.size * (1 - t * 0.6);
          ctx.fillStyle = p.color;
          ctx.fillRect(x - s / 2, y - s / 2, s, s);
        }
      }
      // Run only while crumbs are flying; the last frame clears the canvas, then the loop sleeps.
      raf = particles.current.length ? requestAnimationFrame(draw) : 0;
    };
    wakeFx.current = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    return () => {
      cancelAnimationFrame(raf);
      wakeFx.current = () => {};
    };
  }, []);

  const stuck = stuckSlots(state);
  const total = level.board.cells.filter((c) => c >= 0).length;
  const remaining = state.board.cells.filter((c) => c >= 0).length;
  const progress = total ? (total - remaining) / total : 0;
  const kind = level.config.kind;
  const specials = level.columns.flat().map(specialOf);
  const linkIds = [...new Set(level.columns.flat().flatMap((n) => n.link ?? []))].sort((a, b) => a - b);
  // The hint holds one rule: the newest special on this level.
  const newest = SPECIALS.filter((s) => specials.includes(s.id)).pop();

  const tap = (c: number) => {
    if (canDispatch(state, c)) {
      sfx.tap();
      send({ type: 'tap', column: c });
    } else if (state.status === 'playing') {
      sfx.nope();
      setShake(c);
      clearTimeout(shakeTimer.current); // a second refused tap gets its full shake
      shakeTimer.current = window.setTimeout(() => setShake(null), 300);
    }
  };

  const restart = () => send({ type: 'reset', level });

  /** Sheet actions that keep you on this screen: play the exit, then apply. Sound fires on the tap itself. */
  const closeSheetThen = (apply: () => void) => {
    if (closing) return;
    sfx.tap();
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      apply();
      setClosing(false);
    }, SHEET_EXIT_MS);
  };

  return (
    <div className="game">
      <header className="hud">
        <button className="chip" onClick={onExit} aria-label="Back to levels">
          <BackIcon />
        </button>
        <div className="status">
          <svg className="ring" viewBox="0 0 44 44" aria-hidden="true">
            <circle cx="22" cy="22" r={RING_R} className="ring__track" />
            <circle
              cx="22"
              cy="22"
              r={RING_R}
              className="ring__fill"
              strokeDasharray={RING_C}
              strokeDashoffset={RING_C * (1 - progress)}
            />
          </svg>
          <span className={`ring__num ${String(levelNumber).length >= 4 ? 'ring__num--long' : ''}`} aria-hidden="true">
            {levelNumber}
          </span>
          <span className="status__text">
            <strong title={level.config.sprite.name}>
              <span className="visually-hidden">Level {levelNumber}: </span>
              {level.config.sprite.name}
            </strong>
            <span>
              {kind !== 'classic' && <em className={`tag tag--${kind}`}>{KIND_LABEL[kind]}</em>}
              {Math.floor(progress * 100)}% eaten
            </span>
          </span>
        </div>
        <button className="chip" onClick={restart} aria-label="Restart level">
          <RestartIcon />
        </button>
      </header>

      <section className="stage">
        <div className="tile">
          <BoardCanvas ref={boardRef} board={state.board} original={level.board.cells} palette={level.palette} />
        </div>
        <div className="dock" role="group" aria-label="Waiting slots">
          {state.slots.map((n, k) => (
            <div key={k} className={`slot ${n ? 'slot--busy' : ''}`} ref={(el) => (slotRefs.current[k] = el)}>
              {n && (
                <div className="slot__critter" key={n.id}>
                  <NibblerView color={level.palette[n.color]} left={n.appetite - n.eaten} mood={stuck[k] ? 'sleepy' : 'eating'} />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="queues">
        {state.columns.map((col, c) => {
          const shown = queueTiles(col).slice(0, VISIBLE_PER_COLUMN);
          const more = col.length - shown.reduce((k, t) => k + Math.max(1, t.inCrate), 0);
          const head = col.length ? badgeOf(state, col, 0, linkIds) : null;
          return (
            <button
              key={c}
              className={`queue ${shake === c ? 'queue--nope' : ''}`}
              onClick={() => tap(c)}
              disabled={col.length === 0}
              aria-label={
                col.length
                  ? `Send Nibbler from queue ${c + 1}, ${col.length} waiting${head ? `, ${head[2]}` : ''}`
                  : `Queue ${c + 1} empty`
              }
            >
              {/* The stack and the "+N" line always reserve their full size, so a column that
                  runs low or empties never changes the row's height (and never moves the board).
                  Keyed on the length, not the head (a swap pair changes the head in place):
                  when the head leaves, the column re-mounts and slides up one place. */}
              <span className="queue__stack" key={col.length}>
                {shown.map(({ at, inCrate }, i) => {
                  const n = col[at];
                  const badge = inCrate ? null : badgeOf(state, col, at, linkIds);
                  return (
                    <span
                      key={n.id}
                      className={`queue__item ${badge?.[0] === 'ice' ? 'queue__item--frozen' : ''}`}
                      style={{ ['--i' as string]: i }}
                    >
                      {inCrate ? (
                        <span className="crate">{inCrate}</span>
                      ) : kind === 'mystery' && i > 0 ? (
                        <NibblerView color={HIDDEN_COLOR} left="?" mood="sleepy" />
                      ) : (
                        <NibblerView color={level.palette[n.color]} left={n.appetite} />
                      )}
                      {badge && (
                        <span className={`special special--${badge[0]}`}>
                          {SPECIAL_INFO[badge[0]].icon}
                          {badge[1]}
                        </span>
                      )}
                    </span>
                  );
                })}
              </span>
              <span className="queue__more" aria-hidden={more === 0}>
                {more > 0 ? `+${more}` : ''}
              </span>
              {col.length === 0 && <span className="queue__empty">Done</span>}
            </button>
          );
        })}
      </div>

      <p className="hint">{newest ? SPECIAL_INFO[newest.id].rule : 'Tap a queue to send its Nibbler.'}</p>

      {state.status !== 'playing' && (
        <div className={`scrim ${closing ? 'scrim--closing' : ''}`} role="dialog" aria-modal="true" aria-labelledby="end-title">
          <div className="sheet">
            <span className="sheet__grip" aria-hidden="true" />
            {state.status === 'won' ? (
              <div className="sheet__row">
                <div className="sheet__art sheet__art--won tile">
                  <SpriteThumb sprite={level.config.sprite} size={72} />
                </div>
                <div>
                  <h2 id="end-title">Delicious!</h2>
                  <p>
                    Level {levelNumber} cleared. All {total} bites of the {level.config.sprite.name.toLowerCase()} are gone.
                  </p>
                </div>
              </div>
            ) : (
              <div className="sheet__row">
                <div className="sheet__art sheet__art--jam" aria-hidden="true">
                  <NibblerView color={JAM_COLOR} left={0} mood="sleepy" size={60} />
                </div>
                <div>
                  <h2 id="end-title">Jammed</h2>
                  <p>Nobody can reach their food, and no queue can send a Nibbler.</p>
                </div>
              </div>
            )}
            <div className="sheet__actions">
              {state.status === 'won' ? (
                <>
                  <button className="btn btn--well" onClick={onHome}>
                    Home
                  </button>
                  <button className="btn btn--well" onClick={onExit}>
                    Levels
                  </button>
                  <button className="btn btn--primary" onClick={onNext}>
                    Next level
                  </button>
                </>
              ) : (
                <>
                  <button className="btn btn--well" onClick={onExit}>
                    Levels
                  </button>
                  <button className="btn btn--primary" onClick={() => closeSheetThen(restart)}>
                    Try again
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <canvas ref={fxRef} className="fx" aria-hidden="true" />
    </div>
  );
}
