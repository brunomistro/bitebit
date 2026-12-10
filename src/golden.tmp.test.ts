import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { buildLevel, levelConfig } from './game/levels';
import { ARCHETYPES, generateFood } from './game/procgen';
it('golden', () => {
  const out: unknown[] = [];
  for (let n = 1; n <= 400; n++) { const l = buildLevel(levelConfig(n)); out.push([l.config, l.columns, l.solution, l.palette, l.board]); }
  for (const a of ARCHETYPES) for (let s = 12; s <= 28; s++) for (let k = 0; k < 20; k++) out.push(generateFood({ seed: k * 977 + s, archetype: a.id, size: s, maxColors: 8 }));
  writeFileSync(process.env.GOLDEN_OUT!, JSON.stringify(out));
});
