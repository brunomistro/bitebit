import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// DESIGN.md › Color: a Nibbler's body is its food color and every other part comes
// from the palette's --nib-* tokens. The one fixed color is the highlight, which
// mixes the body with white.
const source = readFileSync(new URL('./NibblerView.tsx', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/.*$/gm, '');

describe('NibblerView colors', () => {
  it('uses no hardcoded colors', () => {
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\b(rgba?|hsla?)\(/);
    expect(source).not.toMatch(/\bblack\b/);
  });

  it('only uses white for the highlight mix', () => {
    const whites = source.match(/\bwhite\b/g) ?? [];
    const highlight = source.match(/color-mix\(in srgb, \$\{color\} \d+%, white\)/g) ?? [];
    expect(whites.length).toBe(highlight.length);
  });
});
