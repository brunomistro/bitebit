import { describe, expect, it } from 'vitest';
import raw from './NibblerView.tsx?raw';

// DESIGN.md › Color: a Nibbler's body is its food color and every other part comes
// from the palette's --nib-* tokens. The one fixed color is the highlight's white.
const source = raw
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/.*$/gm, '');

describe('NibblerView colors', () => {
  it('uses no hardcoded colors', () => {
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\b(rgba?|hsla?)\(/);
    expect(source).not.toMatch(/\bblack\b/);
  });

  it('only uses white for the highlight', () => {
    const whites = source.match(/\bwhite\b/g) ?? [];
    expect(whites).toHaveLength(1);
    expect(source).toMatch(/const shine = .*'white'/);
  });

  // color-mix() needs Safari 16.2+ / Chrome 111+; without it the inline fills go black.
  it('mixes by layering, not color-mix()', () => {
    expect(source).not.toMatch(/color-mix\(/);
  });
});
