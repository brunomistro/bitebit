import { describe, expect, it } from 'vitest';
import { EMPTY, makeBoard, newGame, type Nibbler } from '../game/engine';
import { badgeOf, queueTiles } from './Specials';

const nib = (id: number, extra: Partial<Nibbler> = {}): Nibbler => ({ id, color: 0, appetite: 1, eaten: 0, ...extra });

describe('queue tiles', () => {
  it('folds each crate behind the head into one tile, and lets its Nibblers out at the head', () => {
    const col = [nib(1), nib(2, { crate: 2 }), nib(3, { crate: 2 }), nib(4, { crate: 4 }), nib(5)];
    expect(queueTiles(col)).toEqual([
      { at: 0, inCrate: 0 },
      { at: 1, inCrate: 2 },
      { at: 3, inCrate: 1 },
      { at: 4, inCrate: 0 },
    ]);
    expect(queueTiles(col.slice(1))).toEqual([
      { at: 0, inCrate: 0 },
      { at: 1, inCrate: 1 },
      { at: 2, inCrate: 1 },
      { at: 3, inCrate: 0 },
    ]);
  });
});

describe('special badges', () => {
  const s = { ...newGame(makeBoard(2, 1, [0, 1]), [], 2), taps: 1 };

  it('count down what holds a Nibbler back', () => {
    expect(badgeOf(s, [nib(1, { ice: 3 })], 0, [])).toEqual(['ice', '2', 'frozen for 2 more sends']);
    expect(badgeOf(s, [nib(1, { ice: 1 })], 0, [])).toBeNull();
    const keyed = { ...s, board: { ...s.board, keys: [1] } };
    expect(badgeOf(keyed, [nib(1, { lock: 1 })], 0, [])?.[1]).toBe('1');
    expect(badgeOf({ ...keyed, board: { ...keyed.board, cells: [0, EMPTY] } }, [nib(1, { lock: 1 })], 0, [])).toBeNull();
  });

  it('name the pair a Nibbler is in, and a swap only while both are in the queue', () => {
    expect(badgeOf(s, [nib(9, { link: 9 })], 0, [4, 9])?.[1]).toBe('B');
    const pair = [nib(1, { swap: 1 }), nib(2, { swap: 1 })];
    expect(badgeOf(s, pair, 1, [])?.[0]).toBe('swap');
    expect(badgeOf(s, pair.slice(1), 0, [])).toBeNull();
  });
});
