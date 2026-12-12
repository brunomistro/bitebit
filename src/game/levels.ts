import { SPRITES, type Sprite } from './art';
import { EMPTY, dispatch, exposedCells, makeBoard, step, newGame, type Board, type GameState, type Nibbler } from './engine';
import { ARCHETYPES, generateFood } from './procgen';
import { Rand } from './rng';

export type LevelKind = 'classic' | 'snack' | 'feast' | 'mystery';

/** Special Nibblers (rules in engine.ts). */
export type Special = 'ice' | 'link' | 'crate' | 'swap' | 'lock';

/**
 * When each special first shows up (always alone, on a regular level, so the
 * player meets one new rule at a time) and the most a level gets of it. For
 * `lock` the number is the keys on the level's one lock.
 */
export const SPECIALS: readonly { id: Special; from: number; max: number }[] = [
  { id: 'ice', from: 16, max: 3 },
  { id: 'link', from: 21, max: 3 },
  { id: 'crate', from: 27, max: 2 },
  { id: 'swap', from: 31, max: 3 },
  { id: 'lock', from: 36, max: 2 },
];

/** Which special a Nibbler is (each one is at most one). */
export const specialOf = (n: Nibbler): Special | undefined =>
  n.ice !== undefined
    ? 'ice'
    : n.link !== undefined
      ? 'link'
      : n.crate !== undefined
        ? 'crate'
        : n.swap !== undefined
          ? 'swap'
          : n.lock !== undefined
            ? 'lock'
            : undefined;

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
  /** 'mystery' levels hide every Nibbler except the top of each column. */
  kind: LevelKind;
  /** 0 = easiest … 1 = hardest. Decides the tier (waiting slots + Nibbler columns). */
  difficulty: number;
  /** Index into DIFFICULTY_TIERS. */
  tier: number;
  /** How many of each special Nibbler to place (see SPECIALS). */
  specials: Partial<Record<Special, number>>;
}

export interface Level {
  config: LevelConfig;
  board: Board;
  palette: string[];
  columns: Nibbler[][];
  /** A dispatch order that is guaranteed to clear the board (see playSolution). */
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

/** Cache a pure function of a level number. */
function memo<T>(f: (n: number) => T): (n: number) => T {
  const cache = new Map<number, T>();
  return (n) => {
    if (!cache.has(n)) cache.set(n, f(n));
    return cache.get(n)!;
  };
}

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
export const levelInfo = memo((n): LevelInfo => (n <= HANDMADE_LEVELS ? handmadeInfo(n) : proceduralInfo(n)));

/** The full level, including its picture. Each level is built on its own. */
export const levelConfig = memo((n): LevelConfig => {
  const info = levelInfo(n);
  return { ...info, sprite: n <= HANDMADE_LEVELS ? SPRITES[n - 1] : pictureFor(info) };
});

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
    specials: {},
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
 * Special Nibblers make regular and Feast levels harder (see specialsFor).
 */
function proceduralInfo(n: number): LevelInfo {
  const k = n - HANDMADE_LEVELS; // 1, 2, 3, ...
  const r = new Rand(0x5eed + n * 7919);
  const ramp = Math.min(1, k / 60);
  const kind: LevelKind = n % 10 === 0 ? 'feast' : n % 5 === 0 ? 'snack' : k > 4 && r.chance(0.25) ? 'mystery' : 'classic';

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
    specials: specialsFor(n, kind, ramp),
    size,
    maxColors,
  };
}

/**
 * Special Nibblers, on regular and Feast levels only: Snacks stay a breather
 * and Mystery levels already hide their Nibblers. The level that introduces a
 * special has just one of it. After that, 70% of levels get some: one kind at
 * first, up to three (and more of each) as the ramp climbs.
 */
function specialsFor(n: number, kind: LevelKind, ramp: number): LevelConfig['specials'] {
  const open = SPECIALS.filter((s) => n >= s.from);
  if (open.length === 0 || kind === 'snack' || kind === 'mystery') return {};
  const newest = open[open.length - 1];
  if (n === newest.from) return { [newest.id]: 1 };
  const r = new Rand(0x1ce + n * 7919); // its own stream, so pictures and tiers stay put
  if (!r.chance(0.7)) return {};
  const kinds = r.sample(open, Math.min(open.length, 1 + Math.floor(ramp * 2.99)));
  return Object.fromEntries(kinds.map((s) => [s.id, r.int(1, Math.max(1, Math.round(ramp * s.max)))]));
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
const firstChoiceFingerprint = memo((m) => fingerprint(candidate(levelInfo(m), 0)));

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

/** A frozen Nibbler thaws after this many taps (never more than the solution makes before it). */
const ICE_MIN = 3;
const ICE_MAX = 8;
/** A locked Nibbler has at least this many taps before it, so its keys sit some way into the picture. */
const LOCK_MIN = 4;

/**
 * Build the Nibblers by simulating play with a single slot: repeatedly pick a
 * color that has exposed food and let a Nibbler eat up to a random appetite.
 * Because the real game uses the same eating rule, dispatching the Nibblers in
 * this order always clears the board – every level is solvable.
 */
export function buildLevel(cfg: LevelConfig): Level {
  const rand = new Rand(cfg.seed);
  const { board, palette } = spriteToBoard(cfg.sprite, cfg.scale);
  let sim = newGame(board, [], 1);
  const solution: Nibbler[] = [];
  let id = 1;

  while (sim.status === 'playing') {
    const exposed = exposedCells(sim.board);
    const colors = [...new Set(exposed.map((i) => sim.board.cells[i]))];
    const color = rand.pick(colors);
    const target = rand.int(cfg.bite[0], cfg.bite[1]);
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

  // Special Nibblers. Each is placed against the solution order, so the level stays solvable.
  // `taken` holds solution indexes: one special per Nibbler.
  const want = cfg.specials;
  const sp = new Rand(cfg.seed ^ 0x5bec1a1);
  const taken = new Set<number>();
  const free = (i: number) => i < solution.length && !taken.has(i);

  // Linked: two Nibblers in a row of the solution, so both are on top together and leave in one tap.
  for (let p = 0; p < (want.link ?? 0) && cfg.columns > 1 && cfg.slots > 1; p++) {
    const open = solution.flatMap((_, i) => (free(i) && free(i + 1) ? [i] : []));
    if (open.length === 0) break;
    const i = sp.pick(open);
    taken.add(i).add(i + 1);
    solution[i].link = solution[i + 1].link = solution[i].id;
  }
  // Taps made before each Nibbler of the solution leaves (a linked pair leaves in one).
  const tapsBefore: number[] = [];
  solution.forEach((n, i) => {
    const sameTap = n.link !== undefined && n.link === solution[i - 1]?.link;
    tapsBefore.push(i === 0 ? 0 : tapsBefore[i - 1] + (sameTap ? 0 : 1));
  });
  // Frozen: thaws after no more taps than the solution makes before it.
  for (let q = 0; q < (want.ice ?? 0); q++) {
    const open = solution.flatMap((_, i) => (free(i) && tapsBefore[i] >= ICE_MIN ? [i] : []));
    if (open.length === 0) break;
    const i = sp.pick(open);
    taken.add(i);
    solution[i].ice = Math.min(tapsBefore[i], sp.int(ICE_MIN, ICE_MAX));
  }
  // Locked: picked now, keyed at the end once the solution has been played.
  const lockOpen = want.lock ? solution.flatMap((_, i) => (free(i) && tapsBefore[i] >= LOCK_MIN ? [i] : [])) : [];
  const locked = lockOpen.length ? sp.pick(lockOpen) : -1;
  if (locked >= 0) taken.add(locked);

  // Deal the solution order into columns, keeping order within each column.
  // The two halves of a link never share a column.
  const columns: Nibbler[][] = Array.from({ length: cfg.columns }, () => []);
  for (const n of solution) {
    const mate = n.link === undefined ? undefined : columns.find((c) => c.some((m) => m.link === n.link));
    rand.pick(mate ? columns.filter((c) => c !== mate) : columns).push(n);
  }
  // Never leave a column empty when there is enough to go around.
  for (let c = 0; c < columns.length; c++) {
    if (columns[c].length === 0) {
      const donor = columns.reduce((a, b) => (b.length > a.length ? b : a));
      if (donor.length > 1) columns[c].push(donor.pop()!);
    }
  }

  // Crates and swap pairs are neighbors in a queue, behind its first Nibbler.
  const runs = (len: number) =>
    columns.flatMap((col, c) =>
      col.flatMap((_, p) =>
        p >= 1 && p + len <= col.length && col.slice(p, p + len).every((m) => free(m.id - 1)) ? [[c, p]] : [],
      ),
    );
  for (let q = 0; q < (want.crate ?? 0); q++) {
    const len = sp.int(2, 4);
    const open = runs(len);
    if (open.length === 0) continue;
    const [c, p] = sp.pick(open);
    for (const m of columns[c].slice(p, p + len)) {
      m.crate = columns[c][p].id;
      taken.add(m.id - 1);
    }
  }
  for (let q = 0; q < (want.swap ?? 0); q++) {
    const open = runs(2);
    if (open.length === 0) break;
    const [c, p] = sp.pick(open);
    const [a, b] = columns[c].slice(p, p + 2); // `a` leaves first
    a.swap = b.swap = a.id;
    taken.add(a.id - 1).add(b.id - 1);
    // They trade places on every tap: start them the way round that has `a` on top at its turn.
    if (tapsBefore[a.id - 1] % 2) [columns[c][p], columns[c][p + 1]] = [b, a];
  }

  // Keys go on pixels the solution eats before the locked Nibbler's turn, from the second
  // half of that stretch, so freeing them takes some digging.
  let keyed = board;
  if (locked >= 0) {
    const due = tapsBefore[locked];
    const cells: number[] = [];
    playSolution(board, columns, solution, 2, (cell, taps) => {
      if (taps <= due && taps * 2 >= due) cells.push(cell);
    });
    const keys = sp.sample(cells, Math.min(want.lock ?? 0, cells.length));
    if (keys.length > 0) {
      solution[locked].lock = keys.length;
      keyed = { ...board, keys };
    }
  }
  return { config: cfg, board: keyed, palette, columns: columns.filter((c) => c.length > 0), solution };
}

/**
 * Play a level in its solution order: one tap at a time (a linked pair goes in
 * one), and everyone eats until the slots are empty before the next tap.
 * `onBite` sees each eaten cell with the taps made so far.
 */
export function playSolution(
  board: Board,
  columns: Nibbler[][],
  solution: Nibbler[],
  slots = 2,
  onBite?: (cell: number, taps: number) => void,
): GameState {
  let s = newGame(board, columns, slots);
  for (const nib of solution) {
    const col = s.columns.findIndex((c) => c[0]?.id === nib.id);
    if (col === -1) continue; // left with its linked partner (or the order broke, and the game won't be won)
    s = dispatch(s, col);
    while (s.status === 'playing' && s.slots.some(Boolean)) {
      s = step(s);
      if (s.lastBites.length === 0) break;
      for (const [cell] of s.lastBites) onBite?.(cell, s.taps);
    }
  }
  return s;
}
