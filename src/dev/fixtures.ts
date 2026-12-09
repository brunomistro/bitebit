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

/**
 * Worst case, all at once:
 * - level 1000: 4-digit level number in the ring and copy (levels never end, no cap found)
 * - a 32-char food name (sprites are user-addable in art.ts, no name limit found)
 * - the engine's caps: 5 columns, 5 slots (+1 extra), long queues
 * - 3-digit appetites (bite range grows +4/lap with no cap: level ~260+ reaches 100+)
 */
const WORST: LevelConfig = {
  number: 1000,
  sprite: { ...burger, name: 'Double Bacon Cheeseburger Deluxe' },
  scale: 3,
  columns: 5,
  slots: 5,
  bite: [6, 130], // mixes 3-digit appetites with long queues of small ones
  seed: 4242,
  archetype: 'handmade',
  kind: 'mystery', // the longest tag, and hidden Nibblers behind every head
  mystery: true,
  difficulty: 1,
  tier: 3,
};

/** Every count at exactly one where it can be: one queue, level 1, one cleared. */
const ONE: LevelConfig = {
  number: 1,
  sprite: apple,
  scale: 1,
  columns: 1,
  slots: 3,
  bite: [4, 10],
  seed: 7,
  archetype: 'handmade',
  kind: 'classic',
  mystery: false,
  difficulty: 0,
  tier: 0,
};

export function devLevel(): Level | null {
  if (devData === 'worst') return buildLevel(WORST);
  if (devData === 'one') return buildLevel(ONE);
  return null;
}

/** Level number shown with the fixture. */
export function devLevelNumber(): number | null {
  if (devData === 'worst') return WORST.number;
  if (devData === 'one') return ONE.number;
  return null;
}

/** Progress to render the level grid with: 999 cleared -> 1,005 tiles; 1 cleared -> "1 cleared". */
export function devUnlocked(): number | null {
  if (devData === 'worst') return 1000;
  if (devData === 'one') return 2;
  return null;
}
