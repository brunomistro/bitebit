import { SPRITES, type Sprite } from './art';
import { EMPTY, exposedCells, makeBoard, step, newGame, type Board, type Nibbler } from './engine';

export interface LevelConfig {
  number: number;
  sprite: Sprite;
  scale: number;
  columns: number;
  slots: number;
  bite: [number, number];
  seed: number;
}

export interface Level {
  config: LevelConfig;
  board: Board;
  palette: string[];
  columns: Nibbler[][];
  /** A dispatch order that is guaranteed to clear the board with a single slot. */
  solution: Nibbler[];
}

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Difficulty curve. Levels past the hand-drawn set loop the art with harder settings. */
export function levelConfig(n: number): LevelConfig {
  const idx = (n - 1) % SPRITES.length;
  const lap = Math.floor((n - 1) / SPRITES.length);
  const t = Math.min(1, (n - 1) / 12);
  return {
    number: n,
    sprite: SPRITES[idx],
    scale: n <= 4 ? 1 : 2,
    columns: Math.min(5, 2 + Math.round(t * 2) + lap),
    slots: Math.max(3, 5 - Math.round(t * 1.4) - lap),
    bite: n <= 4 ? [4, 10] : [8 + lap * 2, 22 + lap * 4],
    seed: 1337 + n * 7919,
  };
}

export function spriteToBoard(sprite: Sprite, scale: number): { board: Board; palette: string[] } {
  const keys = Object.keys(sprite.palette);
  const palette = keys.map((k) => sprite.palette[k]);
  const srcW = Math.max(...sprite.rows.map((r) => r.length));
  const srcH = sprite.rows.length;
  const w = srcW * scale;
  const h = srcH * scale;
  const cells = new Array<number>(w * h).fill(EMPTY);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = sprite.rows[Math.floor(y / scale)][Math.floor(x / scale)] ?? '.';
      cells[y * w + x] = ch === '.' ? EMPTY : keys.indexOf(ch);
    }
  }
  return { board: makeBoard(w, h, cells), palette };
}

/**
 * Build the Nibblers by simulating play with a single slot: repeatedly pick a
 * color that has exposed food and let a Nibbler eat up to a random appetite.
 * Because the real game uses the same eating rule, dispatching the Nibblers in
 * this order always clears the board – every level is solvable.
 */
export function buildLevel(cfg: LevelConfig): Level {
  const rand = rng(cfg.seed);
  const { board, palette } = spriteToBoard(cfg.sprite, cfg.scale);
  let sim = newGame(board, [], 1);
  const solution: Nibbler[] = [];
  let id = 1;

  while (sim.status === 'playing') {
    const exposed = exposedCells(sim.board);
    const colors = [...new Set(exposed.map((i) => sim.board.cells[i]))];
    const color = colors[Math.floor(rand() * colors.length)];
    const target = cfg.bite[0] + Math.floor(rand() * (cfg.bite[1] - cfg.bite[0] + 1));
    sim = { ...sim, slots: [{ id, color, appetite: target, eaten: 0 }] };
    let eaten = 0;
    while (eaten < target && sim.status === 'playing') {
      const next = step(sim);
      if (next.lastBites.length === 0) break;
      eaten++;
      sim = next;
    }
    if (sim.status === 'lost') sim = { ...sim, status: 'playing' };
    sim = { ...sim, slots: [null] };
    if (eaten > 0) solution.push({ id: id++, color, appetite: eaten, eaten: 0 });
  }

  // Deal the solution order into columns, keeping order within each column.
  const columns: Nibbler[][] = Array.from({ length: cfg.columns }, () => []);
  for (const n of solution) columns[Math.floor(rand() * cfg.columns)].push(n);
  // Never leave a column empty when there is enough to go around.
  for (let c = 0; c < columns.length; c++) {
    if (columns[c].length === 0) {
      const donor = columns.reduce((a, b) => (b.length > a.length ? b : a));
      if (donor.length > 1) columns[c].push(donor.pop()!);
    }
  }
  return { config: cfg, board, palette, columns: columns.filter((c) => c.length > 0), solution };
}

export const HANDMADE_LEVELS = SPRITES.length;
