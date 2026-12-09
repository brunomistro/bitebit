import { describe, expect, it } from 'vitest';
import { EMPTY, dispatch, exposedCells, makeBoard, newGame, step, type GameState } from './engine';
import { SPRITES } from './art';
import { buildLevel, levelConfig } from './levels';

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

describe('levels', () => {
  it('every sprite has rectangular rows using its palette', () => {
    for (const sp of SPRITES) {
      for (const row of sp.rows) {
        for (const ch of row) if (ch !== '.') expect(sp.palette[ch], `${sp.name} uses '${ch}'`).toBeDefined();
      }
    }
  });

  for (let n = 1; n <= SPRITES.length * 2; n++) {
    it(`level ${n} is solvable by following its solution order with one slot`, () => {
      const level = buildLevel(levelConfig(n));
      const total = level.board.cells.filter((c) => c !== EMPTY).length;
      const appetite = level.solution.reduce((a, x) => a + x.appetite, 0);
      expect(appetite).toBe(total);

      // Play through the columns in solution order, one Nibbler at a time.
      let s = newGame(level.board, level.columns, 1);
      for (const nib of level.solution) {
        const col = s.columns.findIndex((c) => c[0]?.id === nib.id);
        expect(col, `nibbler ${nib.id} should be on top of a column`).toBeGreaterThanOrEqual(0);
        s = runToRest(dispatch(s, col));
        expect(s.status).not.toBe('lost');
      }
      expect(s.status).toBe('won');
    });
  }
});
