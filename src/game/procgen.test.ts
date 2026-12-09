import { describe, expect, it, vi } from 'vitest';
import { EMPTY, dispatch, newGame, step, type GameState } from './engine';
import { ARCHETYPES, MIN_COLOR_DISTANCE, colorDistance, generateFood } from './procgen';
import { DIFFICULTY_TIERS, HANDMADE_LEVELS, archetypeFor, buildLevel, levelConfig, tierFor } from './levels';

const FIRST = HANDMADE_LEVELS + 1;

describe('procedural levels', () => {
  it('every archetype paints something at every size', () => {
    for (const a of ARCHETYPES)
      for (let size = 12; size <= 28; size++)
        for (let seed = 1; seed <= 15; seed++) {
          const s = generateFood({ seed: seed * 31 + size, archetype: a.id, size, maxColors: 6 });
          const cells = s.rows.join('').replace(/\./g, '').length;
          expect(cells, `${a.id} size ${size} seed ${seed}`).toBeGreaterThan(size * 2);
          expect(s.rows.every((r) => r.length === s.rows[0].length)).toBe(true);
        }
  });

  it('never repeats a food family back-to-back', () => {
    for (let k = 1; k < 1000; k++) expect(archetypeFor(k)).not.toBe(archetypeFor(k - 1));
  });

  it('uses every food family once per chapter', () => {
    const ids = ARCHETYPES.map((a) => a.id).sort();
    for (let c = 0; c < 20; c++) {
      const chapter = Array.from({ length: ids.length }, (_, i) => archetypeFor(c * ids.length + i)).sort();
      expect(chapter).toEqual(ids);
    }
  });

  it('the first 1000 procedural pictures are all different', () => {
    const seen = new Set<string>();
    for (let n = FIRST; n < FIRST + 1000; n++) {
      const s = levelConfig(n).sprite;
      const key = JSON.stringify([s.rows, s.palette]);
      expect(seen.has(key), `level ${n} duplicates an earlier picture`).toBe(false);
      seen.add(key);
    }
  });

  it('colors are distinguishable and within the cap', () => {
    for (let n = FIRST; n < FIRST + 300; n++) {
      const cols = Object.values(levelConfig(n).sprite.palette);
      expect(cols.length).toBeLessThanOrEqual(8);
      for (let i = 0; i < cols.length; i++)
        for (let j = i + 1; j < cols.length; j++)
          expect(colorDistance(cols[i], cols[j]), `level ${n}: ${cols[i]} vs ${cols[j]}`).toBeGreaterThanOrEqual(
            MIN_COLOR_DISTANCE,
          );
    }
  });

  it('level configs are deterministic and independent of generation order', async () => {
    const picks = [FIRST + 42, FIRST + 7, 600, FIRST + 150, 2000];
    // Two fresh copies of the module (empty caches), asked in opposite orders.
    vi.resetModules();
    const a = await import('./levels');
    const first = new Map(picks.map((n) => [n, JSON.stringify(a.levelConfig(n))]));
    vi.resetModules();
    const b = await import('./levels');
    for (const n of [...picks].reverse()) expect(JSON.stringify(b.levelConfig(n)), `level ${n}`).toBe(first.get(n));
  });

  it('every level has enough colors to be a puzzle', () => {
    for (let n = FIRST; n < FIRST + 600; n++) {
      const c = levelConfig(n);
      const colors = Object.keys(c.sprite.palette).length;
      expect(colors, `level ${n} (${c.sprite.name})`).toBeGreaterThanOrEqual(c.kind === 'snack' ? 2 : 3);
    }
  });

  it('Snacks and Feasts land on fixed level numbers', () => {
    for (let n = FIRST; n < FIRST + 300; n++) {
      const kind = levelConfig(n).kind;
      if (n % 10 === 0) expect(kind, `level ${n}`).toBe('feast');
      else if (n % 5 === 0) expect(kind, `level ${n}`).toBe('snack');
      else expect(['classic', 'mystery'], `level ${n}`).toContain(kind);
    }
  });

  it('jumping straight to a far level is fast', async () => {
    vi.resetModules();
    const fresh = await import('./levels');
    const t0 = performance.now();
    fresh.levelConfig(5000);
    expect(performance.now() - t0).toBeLessThan(1000);
  });

  const runToRest = (s: GameState) => {
    for (let i = 0; i < 20000 && s.status === 'playing' && s.slots.some(Boolean); i++) s = step(s);
    return s;
  };

  for (let n = FIRST; n < FIRST + 40; n++) {
    it(`level ${n} is solvable`, () => {
      const level = buildLevel(levelConfig(n));
      const total = level.board.cells.filter((c) => c !== EMPTY).length;
      expect(level.solution.reduce((a, x) => a + x.appetite, 0)).toBe(total);
      let s = newGame(level.board, level.columns, 1);
      for (const nib of level.solution) {
        const col = s.columns.findIndex((c) => c[0]?.id === nib.id);
        expect(col).toBeGreaterThanOrEqual(0);
        s = runToRest(dispatch(s, col));
      }
      expect(s.status).toBe('won');
    });
  }
});

describe('slots and Nibbler columns', () => {
  const levels = Array.from({ length: 400 }, (_, i) => levelConfig(i + 1));

  it('every level has 4 or 5 slots and 4 or 5 columns, taken from its tier', () => {
    for (const c of levels) {
      const t = DIFFICULTY_TIERS[c.tier];
      expect(t, `level ${c.number}`).toBeDefined();
      expect([c.slots, c.columns]).toEqual([t.slots, t.columns]);
      expect([4, 5]).toContain(c.slots);
      expect([4, 5]).toContain(c.columns);
    }
  });

  it('follows the fixed progression on regular levels', () => {
    const expected = (n: number) => (n <= 10 ? 0 : n <= 30 ? 1 : n <= 60 ? 2 : 3);
    for (const c of levels.filter((x) => x.kind === 'classic')) expect(c.tier, `level ${c.number}`).toBe(expected(c.number));
  });

  it('never gets easier on regular levels', () => {
    let prev = 0;
    for (const c of levels.filter((x) => x.kind === 'classic')) {
      expect(c.tier).toBeGreaterThanOrEqual(prev);
      prev = c.tier;
    }
  });

  it('level types shift the tier on purpose', () => {
    const base = (n: number) => (n <= 30 ? 1 : n <= 60 ? 2 : 3);
    for (const c of levels.filter((x) => x.number > HANDMADE_LEVELS)) {
      if (c.kind === 'snack') expect(c.tier).toBe(0);
      if (c.kind === 'feast') expect(c.tier).toBe(Math.min(3, base(c.number) + 1));
      if (c.kind === 'mystery') expect(c.tier).toBe(base(c.number) - 1);
    }
  });

  it('is the same every time (no randomness in the rules)', () => {
    for (const c of levels) expect(tierFor(c.difficulty)).toBe(c.tier);
  });

  it('every column actually gets Nibblers, so the board shows the configured count', () => {
    for (const c of levels.slice(0, 60)) expect(buildLevel(c).columns.length, `level ${c.number}`).toBe(c.columns);
  });
});
