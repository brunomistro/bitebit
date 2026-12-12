// DEV ONLY: worst-case data for stress-testing the UI (`?data=worst` / `?data=one`).
// Swaps data at the level boundary, the same place real levels come from.
// Every export is inert in production builds (import.meta.env.DEV is false).
import { SPRITES } from '../game/art';
import { buildLevel, type Level, type LevelConfig } from '../game/levels';

export type DevData = 'demo' | 'worst' | 'one';

export const devData: DevData = (() => {
  if (!import.meta.env.DEV) return 'demo';
  const v = new URLSearchParams(location.search).get('data');
  return v === 'worst' || v === 'one' ? v : 'demo';
})();

const burger = SPRITES.find((s) => s.name === 'Burger') ?? SPRITES[SPRITES.length - 1];
const apple = SPRITES.find((s) => s.name === 'Apple') ?? SPRITES[0];

const FIXTURES: Record<Exclude<DevData, 'demo'>, { config: LevelConfig; unlocked: number }> = {
  /**
   * Worst case, all at once:
   * - level 1000: 4-digit level number in the ring and copy (levels never end, no cap found)
   * - a 32-char food name (sprites are user-addable in art.ts, no name limit found)
   * - the engine's caps: 5 columns, 5 slots (+1 extra), long queues
   * - 3-digit appetites (bite range grows +4/lap with no cap: level ~260+ reaches 100+)
   * - 999 cleared -> 1,005 tiles in the level grid
   */
  worst: {
    config: {
      number: 1000,
      sprite: { ...burger, name: 'Double Bacon Cheeseburger Deluxe' },
      scale: 3,
      columns: 5,
      slots: 5,
      bite: [6, 130], // mixes 3-digit appetites with long queues of small ones
      seed: 4242,
      archetype: 'handmade',
      kind: 'mystery', // the longest tag, and hidden Nibblers behind every head
      difficulty: 1,
      tier: 3,
      specials: { ice: 3, link: 3, crate: 2, swap: 3, lock: 2 }, // every special, at the most a level gets
    },
    unlocked: 1000,
  },
  /** Every count at exactly one where it can be: one queue, level 1, "1 cleared". */
  one: {
    config: {
      number: 1,
      sprite: apple,
      scale: 1,
      columns: 1,
      slots: 3,
      bite: [4, 10],
      seed: 7,
      archetype: 'handmade',
      kind: 'classic',
      difficulty: 0,
      tier: 0,
      specials: {},
    },
    unlocked: 2,
  },
};

const fixture = devData === 'demo' ? null : FIXTURES[devData];

export const devLevel = (): Level | null => (fixture ? buildLevel(fixture.config) : null);

/** Level number shown with the fixture. */
export const devLevelNumber = (): number | null => fixture?.config.number ?? null;

/** Progress to render the level grid with. */
export const devUnlocked = (): number | null => fixture?.unlocked ?? null;
