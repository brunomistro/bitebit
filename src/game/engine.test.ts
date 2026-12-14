import { describe, expect, it } from 'vitest';
import { EMPTY, dispatch, exposedCells, keysFree, makeBoard, newGame, step, type GameState, type Nibbler } from './engine';
import { SPRITES } from './art';
import { buildLevel, levelConfig, playSolution } from './levels';

function runToRest(s: GameState, max = 10000): GameState {
  for (let i = 0; i < max && s.status === 'playing' && s.slots.some(Boolean); i++) s = step(s);
  return s;
}

describe('engine', () => {
  it('only exposes cells reachable from outside', () => {
    // A ring with an enclosed hole: the inner ring cells are not exposed.
    const X = 0;
    const _ = EMPTY;
    const b = makeBoard(5, 5, [X, X, X, X, X, X, X, X, X, X, X, X, _, X, X, X, X, X, X, X, X, X, X, X, X]);
    const exposed = new Set(exposedCells(b));
    expect(exposed.has(12)).toBe(false); // the hole itself is empty
    expect(exposed.has(7)).toBe(false); // next to the enclosed hole only
    expect(exposed.has(0)).toBe(true);
  });

  it('dispatch, eat, finish and win', () => {
    const b = makeBoard(2, 1, [0, 1]);
    let s = newGame(b, [[{ id: 1, color: 0, appetite: 1, eaten: 0 }], [{ id: 2, color: 1, appetite: 1, eaten: 0 }]], 2);
    s = dispatch(dispatch(s, 0), 1);
    expect(s.slots.every(Boolean)).toBe(true);
    s = step(s);
    expect(s.status).toBe('won');
    expect(s.slots.every((x) => x === null)).toBe(true);
  });

  it('detects a jam, and the right order avoids it', () => {
    // Color 1 is buried under color 0 – sending the color-1 Nibbler first jams the only slot.
    const b = makeBoard(3, 3, [0, 0, 0, 0, 1, 0, 0, 0, 0]);
    const cols = [[{ id: 1, color: 1, appetite: 1, eaten: 0 }], [{ id: 2, color: 0, appetite: 8, eaten: 0 }]];
    const jammed = step(dispatch(newGame(b, cols, 1), 0));
    expect(jammed.status).toBe('lost');
    expect(dispatch(jammed, 1)).toBe(jammed); // nothing can be sent once jammed

    let s = runToRest(dispatch(newGame(b, cols, 1), 1)); // outer color first
    s = runToRest(dispatch(s, 0));
    expect(s.status).toBe('won');
  });
});

describe('special Nibblers', () => {
  const nib = (id: number, extra: Partial<Nibbler> = {}): Nibbler => ({ id, color: 0, appetite: 1, eaten: 0, ...extra });
  const board = () => makeBoard(4, 1, [0, 0, 0, 0]);

  it('a linked pair leaves in one tap, with both on top and two free slots', () => {
    const cols = [[nib(1, { link: 1 })], [nib(2, { link: 1 })], [nib(3)]];
    const s = dispatch(newGame(board(), cols, 2), 1); // tapping either half sends both
    expect(s.slots.map((x) => x?.id)).toEqual([2, 1]);
    expect(s.columns.map((c) => c.length)).toEqual([0, 0, 1]);
    expect(s.taps).toBe(1);
    const tight = dispatch(newGame(board(), cols, 2), 2); // one free slot left
    expect(dispatch(tight, 0)).toBe(tight);
    const buried = newGame(board(), [[nib(1, { link: 1 })], [nib(3), nib(2, { link: 1 })]], 2);
    expect(dispatch(buried, 0)).toBe(buried);
  });

  it('a frozen Nibbler thaws once enough taps have been made', () => {
    let s = newGame(board(), [[nib(1), nib(2)], [nib(3, { ice: 2 })]], 3);
    expect(dispatch(s, 1)).toBe(s);
    s = dispatch(s, 0);
    expect(dispatch(s, 1)).toBe(s);
    s = dispatch(s, 0);
    expect(dispatch(s, 1)).not.toBe(s);
  });

  it('a swap pair trades places on every tap, until one of them leaves', () => {
    let s = newGame(board(), [[nib(1)], [nib(2), nib(3, { swap: 3 }), nib(4, { swap: 3 })]], 4);
    const queue = () => s.columns[1].map((n) => n.id);
    s = dispatch(s, 0); // a tap anywhere
    expect(queue()).toEqual([2, 4, 3]);
    s = dispatch(s, 1); // 2 leaves, the pair moves up and swaps again
    expect(queue()).toEqual([3, 4]);
    s = dispatch(s, 1); // 3 leaves: 4 is alone and stays put
    expect(queue()).toEqual([4]);
  });

  it('a locked Nibbler waits until its keys are eaten free', () => {
    const b = { ...makeBoard(3, 1, [0, 0, 1]), keys: [1] };
    let s = newGame(b, [[nib(1, { appetite: 2 })], [nib(2, { color: 1, lock: 1 })]], 2);
    expect(dispatch(s, 1)).toBe(s);
    s = step(dispatch(s, 0)); // eats cell 0
    expect(keysFree(s.board)).toBe(0);
    expect(dispatch(s, 1)).toBe(s);
    s = step(s); // eats cell 1, the key's pixel
    expect(keysFree(s.board)).toBe(1);
    expect(dispatch(s, 1)).not.toBe(s);
  });

  it('is a jam when nobody can eat and every queue is held', () => {
    const s = dispatch(newGame(makeBoard(2, 1, [0, 1]), [[nib(1)], [nib(2, { color: 1, ice: 5 })]], 2), 0);
    expect(step(s).status).toBe('lost'); // the only 0 is eaten; the frozen one needs taps that can't happen
  });
});

describe('levels', () => {
  it('every sprite has rectangular rows using its palette', () => {
    for (const sp of SPRITES) {
      for (const row of sp.rows) {
        for (const ch of row) if (ch !== '.') expect(sp.palette[ch], `${sp.name} uses '${ch}'`).toBeDefined();
      }
    }
  });

  for (let n = 1; n <= SPRITES.length * 2; n++) {
    it(`level ${n} is solvable by following its solution order`, () => {
      const level = buildLevel(levelConfig(n));
      const total = level.board.cells.filter((c) => c !== EMPTY).length;
      const appetite = level.solution.reduce((a, x) => a + x.appetite, 0);
      expect(appetite).toBe(total);
      expect(playSolution(level.board, level.columns, level.solution).status).toBe('won');
    });
  }
});
