import { SPRITES, type Sprite } from './art';
import { EMPTY, exposedCells, makeBoard, step, newGame, type Board, type Nibbler } from './engine';
import { ARCHETYPES, generateFood } from './procgen';
import { Rand, rng } from './rng';

export { rng };

export type LevelKind = 'classic' | 'snack' | 'feast' | 'mystery';

export interface LevelConfig {
  number: number;
  sprite: Sprite;
  scale: number;
  columns: number;
  slots: number;
  bite: [number, number];
  seed: number;
  /** Food family of the picture ('handmade' for the tutorial set). */
  archetype: string;
  kind: LevelKind;
  /** Mystery levels hide every Nibbler except the top of each column. */
  mystery: boolean;
  /** 0 = easiest … 1 = hardest. Decides the tier (waiting slots + Nibbler columns). */
  difficulty: number;
  /** Index into DIFFICULTY_TIERS. */
  tier: number;
}

export interface Level {
  config: LevelConfig;
  board: Board;
  palette: string[];
  columns: Nibbler[][];
  /** A dispatch order that is guaranteed to clear the board with a single slot. */
  solution: Nibbler[];
}

/** Levels 1..HANDMADE_LEVELS use the hand-drawn art as a gentle tutorial. */
export const HANDMADE_LEVELS = SPRITES.length;

/** Everything about a level except its picture. Cheap: no art is generated. */
export type LevelInfo = Omit<LevelConfig, 'sprite'> & {
  /** Canvas size handed to the food generator (procedural levels). */
  size: number;
  maxColors: number;
};

const infoCache = new Map<number, LevelInfo>();
const configCache = new Map<number, LevelConfig>();

/**
 * Archetypes are dealt from a shuffled deck, one deck per "chapter": every food
 * family shows up once per chapter and the same family never appears twice in
 * a row (also across chapter boundaries). Decks are cached and built
 * iteratively, so asking for a far-away level stays cheap.
 */
const deckCache: string[][] = [];
function deck(c: number): string[] {
  const ids = ARCHETYPES.map((a) => a.id);
  for (let i = deckCache.length; i <= c; i++) {
    const d = new Rand(0xa11ce + i * 104729).shuffle(ids);
    if (i > 0 && d[0] === deckCache[i - 1][ids.length - 1]) [d[0], d[1]] = [d[1], d[0]];
    deckCache.push(d);
  }
  return deckCache[c];
}

export function archetypeFor(k: number): string {
  const n = ARCHETYPES.length;
  return deck(Math.floor(k / n))[k % n];
}

/**
 * Fixed rule sets, from easiest to hardest. A level's difficulty picks exactly
 * one; nothing is random. Slots and columns are always 4 or 5.
 *   - Fewer columns: the Nibbler you need is more often buried under others.
 *   - Fewer slots: less room to park a Nibbler that can't eat yet. That's the
 *     harsher squeeze (a full row of stuck Nibblers is a loss), so columns
 *     tighten first and slots second.
 */
export const DIFFICULTY_TIERS = [
  { name: 'Easy', from: 0, slots: 5, columns: 5 },
  { name: 'Medium', from: 0.25, slots: 5, columns: 4 },
  { name: 'Hard', from: 0.5, slots: 4, columns: 5 },
  { name: 'Expert', from: 0.75, slots: 4, columns: 4 },
] as const;

export function tierFor(difficulty: number): number {
  let t = 0;
  DIFFICULTY_TIERS.forEach((tier, i) => {
    if (difficulty >= tier.from) t = i;
  });
  return t;
}

function rules(difficulty: number) {
  const tier = tierFor(difficulty);
  const { slots, columns } = DIFFICULTY_TIERS[tier];
  return { difficulty, tier, slots, columns };
}

/** A level's rules (kind, tier, slots, columns, …) without generating its picture. */
export function levelInfo(n: number): LevelInfo {
  let info = infoCache.get(n);
  if (!info) infoCache.set(n, (info = n <= HANDMADE_LEVELS ? handmadeInfo(n) : proceduralInfo(n)));
  return info;
}

/** The full level, including its picture. Each level is built on its own. */
export function levelConfig(n: number): LevelConfig {
  let cfg = configCache.get(n);
  if (!cfg) {
    const info = levelInfo(n);
    const sprite = n <= HANDMADE_LEVELS ? SPRITES[n - 1] : pictureFor(info);
    configCache.set(n, (cfg = { ...info, sprite }));
  }
  return cfg;
}

function handmadeInfo(n: number): LevelInfo {
  // Tutorial: 0 for the first three levels, rising to 0.35 at level 13
  // (levels 1–10 Easy, 11–13 Medium), so it flows straight into level 14.
  const difficulty = n <= 3 ? 0 : Math.min(0.35, ((n - 3) / 10) * 0.35);
  const rows = SPRITES[n - 1].rows;
  return {
    number: n,
    scale: n <= 4 ? 1 : 2,
    ...rules(difficulty),
    bite: n <= 4 ? [4, 10] : [8, 22],
    seed: 1337 + n * 7919,
    archetype: 'handmade',
    kind: 'classic',
    mystery: false,
    size: Math.max(rows.length, rows[0].length),
    maxColors: Object.keys(SPRITES[n - 1].palette).length,
  };
}

/**
 * Endless procedural levels. Difficulty climbs from 0.35 to 0.85 over the first
 * 60 generated levels and then stays there:
 *   levels 14–30 Medium (5 slots, 4 columns)
 *   levels 31–60 Hard   (4 slots, 5 columns)
 *   levels 61+   Expert (4 slots, 4 columns)
 * Level types shift that on purpose, on fixed level numbers:
 *   levels ending in 5 → Snack   (a breather: always Easy, 5 + 5)
 *   levels ending in 0 → Feast   (bigger picture, one tier tougher)
 *   otherwise ~25%, from level 18 → Mystery (hidden Nibblers, one tier easier)
 */
function proceduralInfo(n: number): LevelInfo {
  const k = n - HANDMADE_LEVELS; // 1, 2, 3, ...
  const r = new Rand(0x5eed + n * 7919);
  const ramp = Math.min(1, k / 60);
  const kind: LevelKind =
    n % 10 === 0 ? 'feast' : n % 5 === 0 ? 'snack' : k > 4 && r.chance(0.25) ? 'mystery' : 'classic';

  let size = Math.round(15 + ramp * 9) + r.int(-1, 1);
  let difficulty = 0.35 + ramp * 0.5; // 0.35 → 0.85
  let maxColors = 4 + Math.round(ramp * 3);
  let bite: [number, number] = [6 + Math.round(ramp * 6), 14 + Math.round(ramp * 12)];

  if (kind === 'snack') {
    size = Math.max(12, size - 5);
    difficulty = 0.1;
    maxColors = Math.max(3, maxColors - 2);
    bite = [5, 12];
  } else if (kind === 'feast') {
    size = Math.min(28, size + 4);
    difficulty = Math.min(1, difficulty + 0.25);
    maxColors = Math.min(8, maxColors + 1);
    bite = [bite[0] + 4, bite[1] + 8];
  } else if (kind === 'mystery') {
    difficulty = Math.max(0, difficulty - 0.25);
  }

  return {
    number: n,
    scale: 1,
    ...rules(difficulty),
    bite,
    seed: 1337 + n * 7919,
    archetype: archetypeFor(k - 1),
    kind,
    mystery: kind === 'mystery',
    size,
    maxColors,
  };
}

// ---------------------------------------------------------------------------
// Pictures
// ---------------------------------------------------------------------------

/** How many earlier levels of the same food family a new picture must differ from. */
export const REPEAT_WINDOW = 30;

const fingerprint = (s: Sprite) => s.rows.join('/') + JSON.stringify(s.palette);

function candidate(info: LevelInfo, salt: number): Sprite {
  const seed = (0xf00d + info.number * 2654435761 + salt * 40503) >>> 0;
  return generateFood({ seed, archetype: info.archetype, size: info.size, maxColors: info.maxColors });
}

/** Fingerprint of a level's first-choice picture (cached; no recursion). */
const firstChoice = new Map<number, string>();
function firstChoiceFingerprint(m: number): string {
  let f = firstChoice.get(m);
  if (f === undefined) firstChoice.set(m, (f = fingerprint(candidate(levelInfo(m), 0))));
  return f;
}

/**
 * A level's picture depends only on its own number. It is re-rolled (a fixed
 * sequence of salts, so still deterministic) when it:
 *  - has too few colours to be a puzzle (at least 3, or 2 on a Snack), or
 *  - matches the first-choice picture of any of the previous REPEAT_WINDOW
 *    levels of the same food family (≈ the last 330 levels).
 * Building level N never requires building the levels before it, so jumping
 * to level 600 costs about as much as level 20.
 */
function pictureFor(info: LevelInfo): Sprite {
  const recent = new Set<string>();
  for (let m = info.number - 1, found = 0; m > HANDMADE_LEVELS && found < REPEAT_WINDOW; m--) {
    if (levelInfo(m).archetype !== info.archetype) continue;
    recent.add(firstChoiceFingerprint(m));
    found++;
  }
  const minColors = info.kind === 'snack' ? 2 : 3;
  let fallback: Sprite | null = null;
  for (let salt = 0; salt < 60; salt++) {
    const s = candidate(info, salt);
    if (recent.has(fingerprint(s))) continue;
    if (Object.keys(s.palette).length >= minColors) return s;
    if (!fallback && Object.keys(s.palette).length >= 2) fallback = s;
  }
  return fallback ?? candidate(info, 0);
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

  // Small pictures may not have enough Nibblers to fill every column. Split the
  // hungriest one into two consecutive Nibblers of the same color until each
  // column can get at least two. Eating the parts back-to-back is exactly what
  // the original did, so the level stays solvable.
  while (solution.length < cfg.columns * 2) {
    let big = 0;
    for (let i = 1; i < solution.length; i++) if (solution[i].appetite > solution[big].appetite) big = i;
    const nib = solution[big];
    if (nib.appetite < 2) break;
    const first = Math.ceil(nib.appetite / 2);
    solution.splice(big, 1, { ...nib, appetite: first }, { ...nib, appetite: nib.appetite - first });
  }
  solution.forEach((nib, i) => (nib.id = i + 1));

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
