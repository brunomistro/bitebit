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
 * - Win: the board is empty. Lose: every slot is occupied and none of the
 *   waiting Nibblers can reach food of its color (a jam).
 */

export const EMPTY = -1;

export interface Nibbler {
  id: number;
  color: number;
  appetite: number;
  eaten: number;
}

export interface Board {
  w: number;
  h: number;
  cells: number[];
  /** Static "peel order" priority: cells closer to the outside get eaten first. */
  depth: number[];
}

export type Status = 'playing' | 'won' | 'lost';

export interface GameState {
  board: Board;
  /** columns[c][0] is the top (next to dispatch). */
  columns: Nibbler[][];
  slots: (Nibbler | null)[];
  status: Status;
  extraSlotUsed: boolean;
  /** Cells eaten during the last tick, for animation: [cellIndex, slotIndex]. */
  lastBites: [number, number][];
  /** Nibblers that finished during the last tick (slot indexes). */
  lastFull: number[];
  tick: number;
}

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** BFS distance of every cell from the outside of the picture (edges + outer empty space). */
export function computeDepth(w: number, h: number, cells: number[]): number[] {
  const depth = new Array<number>(w * h).fill(Infinity);
  const queue: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        const i = y * w + x;
        depth[i] = cells[i] === EMPTY ? 0 : 1;
        queue.push(i);
      }
    }
  }
  // 0-1 BFS-ish: simple Dijkstra on tiny grids via repeated relaxation queue.
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    const x = i % w;
    const y = (i - x) / w;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      const d = depth[i] + (cells[j] === EMPTY ? 0 : 1);
      if (d < depth[j]) {
        depth[j] = d;
        queue.push(j);
      }
    }
  }
  return depth;
}

/** Boolean mask of empty cells reachable from the outside of the board. */
function outsideMask(b: Board): Uint8Array {
  const { w, h, cells } = b;
  const out = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        const i = y * w + x;
        if (cells[i] === EMPTY && !out[i]) {
          out[i] = 1;
          stack.push(i);
        }
      }
    }
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (!out[j] && cells[j] === EMPTY) {
        out[j] = 1;
        stack.push(j);
      }
    }
  }
  return out;
}

/** List of exposed (edible) cell indexes. */
export function exposedCells(b: Board): number[] {
  const { w, h, cells } = b;
  const out = outsideMask(b);
  const res: number[] = [];
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === EMPTY) continue;
    const x = i % w;
    const y = (i - x) / w;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
      res.push(i);
      continue;
    }
    if (out[i - 1] || out[i + 1] || out[i - w] || out[i + w]) res.push(i);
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

export function isBoardEmpty(b: Board): boolean {
  return b.cells.every((c) => c === EMPTY);
}

export function newGame(board: Board, columns: Nibbler[][], slots: number): GameState {
  return {
    board: { ...board, cells: board.cells.slice() },
    columns: columns.map((c) => c.map((n) => ({ ...n }))),
    slots: new Array(slots).fill(null),
    status: 'playing',
    extraSlotUsed: false,
    lastBites: [],
    lastFull: [],
    tick: 0,
  };
}

/** Send the top Nibbler of a column to the first free slot. Returns same state if not possible. */
export function dispatch(s: GameState, column: number): GameState {
  if (s.status !== 'playing') return s;
  const col = s.columns[column];
  if (!col || col.length === 0) return s;
  const free = s.slots.indexOf(null);
  if (free === -1) return s;
  const columns = s.columns.slice();
  columns[column] = col.slice(1);
  const slots = s.slots.slice();
  slots[free] = { ...col[0] };
  return { ...s, columns, slots };
}

export function canDispatch(s: GameState, column: number): boolean {
  return s.status === 'playing' && s.columns[column]?.length > 0 && s.slots.includes(null);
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
    const exposed = exposedCells(board);
    const cell = pickCell(board, exposed, n.color);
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

  let status: Status = 'playing';
  if (isBoardEmpty(board)) status = 'won';
  else if (lastBites.length === 0 && slots.every((n) => n !== null)) status = 'lost';

  return { ...s, board, slots, status, lastBites, lastFull, tick: s.tick + 1 };
}

/** Booster: add one more waiting slot (once per level). Also revives a jammed game. */
export function addSlot(s: GameState): GameState {
  if (s.extraSlotUsed || s.status === 'won') return s;
  return { ...s, slots: [...s.slots, null], extraSlotUsed: true, status: 'playing' };
}
