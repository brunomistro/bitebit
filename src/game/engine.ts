/**
 * Pure game logic for Bitebit. No React, no DOM – easy to test.
 *
 * Rules
 * -----
 * - The board is a pixel picture. Cell value = palette index, or EMPTY.
 * - A cell is *exposed* when it touches the outside of the picture: it lies on
 *   the board edge or next to an empty cell that is connected to the edge.
 *   (Holes enclosed by food are not reachable until something is eaten.)
 * - The player taps a column to send its top Nibbler into a free waiting slot.
 * - Each tick, every Nibbler in a slot eats one exposed cell of its own color.
 *   When it has eaten `appetite` cells it is full and leaves its slot.
 * - Win: the board is empty. Lose (a jam): no Nibbler in a slot can reach food
 *   of its color, and no queue can send one.
 * - Special Nibblers (levels.ts picks the levels). A tap is one successful send.
 *   linked  two Nibblers in different queues share a `link`. One tap sends
 *           both, so both must be on top and two slots must be free.
 *   frozen  a Nibbler with `ice` thaws once that many taps have been made.
 *   swap    two neighbors in a queue share a `swap` and trade places on every
 *           tap, until one of them leaves.
 *   crate   neighbors in a queue sharing a `crate` hide in one crate that lets
 *           them out one at a time. Only the screen treats them differently.
 *   locked  a Nibbler with `lock` can't be sent until that many keys on the
 *           picture are free. A key is free once its pixel has been eaten.
 * - There are no boosters: slot and column counts come from the level's
 *   difficulty tier (see levels.ts).
 */

export const EMPTY = -1;

export interface Nibbler {
  id: number;
  color: number;
  appetite: number;
  eaten: number;
  /** Linked pair id, shared with a Nibbler in another queue. */
  link?: number;
  /** Frozen until this many taps have been made. */
  ice?: number;
  /** Swap pair id, shared with a neighbor in the same queue. */
  swap?: number;
  /** Crate id, shared with the neighbors in the same crate. */
  crate?: number;
  /** Keys that must be free before this Nibbler can be sent. */
  lock?: number;
}

export interface Board {
  w: number;
  h: number;
  cells: number[];
  /** Static "peel order" priority: cells closer to the outside get eaten first. */
  depth: number[];
  /** Cells with a key on them (levels with a lock). */
  keys?: number[];
}

export type Status = 'playing' | 'won' | 'lost';

export interface GameState {
  board: Board;
  /** columns[c][0] is the top (next to dispatch). */
  columns: Nibbler[][];
  slots: (Nibbler | null)[];
  status: Status;
  /** Cells eaten during the last tick, for animation: [cellIndex, slotIndex]. */
  lastBites: [number, number][];
  /** Nibblers that finished during the last tick (slot indexes). */
  lastFull: number[];
  tick: number;
  /** Successful sends so far (a linked pair is one). Thaws frozen Nibblers. */
  taps: number;
}

function onEdge(i: number, w: number, h: number): boolean {
  const x = i % w;
  const y = (i - x) / w;
  return x === 0 || y === 0 || x === w - 1 || y === h - 1;
}

/** In-bounds 4-neighbors of cell `i`. */
function neighbors(i: number, w: number, h: number): number[] {
  const x = i % w;
  const y = (i - x) / w;
  const res: number[] = [];
  if (x < w - 1) res.push(i + 1);
  if (x > 0) res.push(i - 1);
  if (y < h - 1) res.push(i + w);
  if (y > 0) res.push(i - w);
  return res;
}

/** BFS distance of every cell from the outside of the picture (edges + outer empty space). */
function computeDepth(w: number, h: number, cells: number[]): number[] {
  const depth = new Array<number>(w * h).fill(Infinity);
  const queue: number[] = [];
  for (let i = 0; i < cells.length; i++) {
    if (!onEdge(i, w, h)) continue;
    depth[i] = cells[i] === EMPTY ? 0 : 1;
    queue.push(i);
  }
  // Relax until stable: a cell is re-queued whenever a shorter path reaches it.
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    for (const j of neighbors(i, w, h)) {
      const d = depth[i] + (cells[j] === EMPTY ? 0 : 1);
      if (d < depth[j]) {
        depth[j] = d;
        queue.push(j);
      }
    }
  }
  return depth;
}

/** Exposed (edible) cell indexes: food on the edge, or next to empty space connected to the edge. */
export function exposedCells(b: Board): number[] {
  const { w, h, cells } = b;
  const outside = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === EMPTY && onEdge(i, w, h)) {
      outside[i] = 1;
      stack.push(i);
    }
  }
  while (stack.length) {
    for (const j of neighbors(stack.pop()!, w, h)) {
      if (!outside[j] && cells[j] === EMPTY) {
        outside[j] = 1;
        stack.push(j);
      }
    }
  }
  const res: number[] = [];
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== EMPTY && (onEdge(i, w, h) || neighbors(i, w, h).some((j) => outside[j]))) res.push(i);
  }
  return res;
}

/** Deterministic choice: the shallowest exposed cell of `color`, ties by reading order. */
function pickCell(b: Board, exposed: number[], color: number): number {
  let best = -1;
  for (const i of exposed) {
    if (b.cells[i] !== color) continue;
    if (best === -1 || b.depth[i] < b.depth[best]) best = i;
  }
  return best;
}

export function makeBoard(w: number, h: number, cells: number[]): Board {
  return { w, h, cells: cells.slice(), depth: computeDepth(w, h, cells) };
}

export function newGame(board: Board, columns: Nibbler[][], slots: number): GameState {
  return {
    board: { ...board, cells: board.cells.slice() },
    columns: columns.map((c) => c.map((n) => ({ ...n }))),
    slots: new Array(slots).fill(null),
    status: 'playing',
    lastBites: [],
    lastFull: [],
    tick: 0,
    taps: 0,
  };
}

/** Keys already free: their pixel has been eaten. */
export const keysFree = (b: Board): number => (b.keys ?? []).filter((i) => b.cells[i] === EMPTY).length;

/** True while a Nibbler is frozen or locked. */
export const isHeld = (s: GameState, n: Nibbler): boolean =>
  (n.ice !== undefined && s.taps < n.ice) || (n.lock !== undefined && keysFree(s.board) < n.lock);

/** Every swap pair still together in a queue trades places. */
function swapPairs(col: Nibbler[]): Nibbler[] {
  const c = col.slice();
  for (let k = 0; k + 1 < c.length; k++) {
    if (c[k].swap !== undefined && c[k].swap === c[k + 1].swap) {
      [c[k], c[k + 1]] = [c[k + 1], c[k]];
      k++;
    }
  }
  return c;
}

/** Send the top Nibbler of a column (and its linked partner) to free slots. Returns the same state if it can't go. */
export function dispatch(s: GameState, column: number): GameState {
  if (s.status !== 'playing') return s;
  const top = s.columns[column]?.[0];
  if (!top || isHeld(s, top)) return s;
  const out = [column];
  if (top.link !== undefined) {
    const mate = s.columns.findIndex((c, i) => i !== column && c[0]?.link === top.link);
    if (mate === -1 || isHeld(s, s.columns[mate][0])) return s;
    out.push(mate);
  }
  const free = s.slots.flatMap((n, k) => (n === null ? [k] : []));
  if (free.length < out.length) return s;
  const slots = s.slots.slice();
  out.forEach((c, i) => (slots[free[i]] = { ...s.columns[c][0] }));
  const columns = s.columns.map((c, i) => swapPairs(out.includes(i) ? c.slice(1) : c));
  return { ...s, columns, slots, taps: s.taps + 1 };
}

export function canDispatch(s: GameState, column: number): boolean {
  return dispatch(s, column) !== s;
}

/** Which slot Nibblers currently have nothing to eat. */
export function stuckSlots(s: GameState): boolean[] {
  const exposed = exposedCells(s.board);
  const colors = new Set(exposed.map((i) => s.board.cells[i]));
  return s.slots.map((n) => n !== null && !colors.has(n.color));
}

/** Advance the simulation by one bite per waiting Nibbler. */
export function step(s: GameState): GameState {
  if (s.status !== 'playing') return s;
  const cells = s.board.cells.slice();
  const board: Board = { ...s.board, cells };
  const slots = s.slots.slice();
  const lastBites: [number, number][] = [];
  const lastFull: number[] = [];

  for (let k = 0; k < slots.length; k++) {
    const n = slots[k];
    if (!n) continue;
    const cell = pickCell(board, exposedCells(board), n.color);
    if (cell === -1) continue;
    cells[cell] = EMPTY;
    lastBites.push([cell, k]);
    const eaten = n.eaten + 1;
    if (eaten >= n.appetite) {
      slots[k] = null;
      lastFull.push(k);
    } else {
      slots[k] = { ...n, eaten };
    }
  }

  const next: GameState = { ...s, board, slots, lastBites, lastFull, tick: s.tick + 1 };
  let status: Status = 'playing';
  if (cells.every((c) => c === EMPTY)) status = 'won';
  else {
    // Jammed: nobody in a slot can eat, and no queue can send anyone who could help.
    const colors = new Set(exposedCells(board).map((i) => cells[i]));
    const canEat = slots.some((n) => n !== null && colors.has(n.color));
    if (!canEat && !next.columns.some((_, c) => canDispatch(next, c))) status = 'lost';
  }
  return { ...next, status };
}
