/**
 * Procedural pixel-food generator.
 *
 * Every archetype (fruit, donut, cake, …) is a little painter with many random
 * knobs: shape, size, flavor colors, toppings, decorations, mirroring. A level
 * number seeds the RNG, so level N always looks the same for everyone, but no two
 * levels look alike.
 *
 * After painting, `tidy` merges colors that are too similar to tell apart
 * (important for a color-matching game) and caps the color count to the
 * level's difficulty.
 */
import type { Sprite } from './art';
import { Rand } from './rng';

// ---------------------------------------------------------------------------
// Color helpers
// ---------------------------------------------------------------------------

type RGB = [number, number, number];

function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: RGB): string {
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Mix toward black (amt < 0) or white (amt > 0). */
export function shade(hex: string, amt: number): string {
  const c = hexToRgb(hex);
  const t = amt < 0 ? 0 : 255;
  const k = Math.abs(amt);
  return rgbToHex(c.map((v) => Math.round(v + (t - v) * k)) as RGB);
}

/** "Redmean" perceptual distance. ~150+ reads as clearly different colors. */
export function colorDistance(a: string, b: string): number {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

export const MIN_COLOR_DISTANCE = 150;

// ---------------------------------------------------------------------------
// Pixel painter
// ---------------------------------------------------------------------------

type Cell = string | null;
type Only = (cur: Cell) => boolean;

const any: Only = () => true;
const filled: Only = (c) => c !== null;
const on =
  (...cols: Cell[]): Only =>
  (c) =>
    cols.includes(c);

export class Pix {
  c: Cell[];
  constructor(
    public w: number,
    public h: number,
  ) {
    this.c = new Array<Cell>(w * h).fill(null);
  }
  get(x: number, y: number): Cell {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.c[y * this.w + x] : null;
  }
  set(x: number, y: number, col: Cell, only: Only = any) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    if (only(this.c[i])) this.c[i] = col;
  }
  /** Paint every cell whose center passes `test`. */
  paint(test: (x: number, y: number) => boolean, col: Cell, only: Only = any) {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        if (only(this.c[i]) && test(x + 0.5, y + 0.5)) this.c[i] = col;
      }
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, col: Cell, only: Only = any) {
    this.paint((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, col, only);
  }
  circle(cx: number, cy: number, r: number, col: Cell, only: Only = any) {
    this.ellipse(cx, cy, r, r, col, only);
  }
  /** Inclusive cell rectangle. */
  rect(x0: number, y0: number, x1: number, y1: number, col: Cell, only: Only = any) {
    for (let y = Math.round(y0); y <= Math.round(y1); y++)
      for (let x = Math.round(x0); x <= Math.round(x1); x++) this.set(x, y, col, only);
  }
  line(x0: number, y0: number, x1: number, y1: number, col: Cell, only: Only = any) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      this.set(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t), col, only);
    }
  }
  /** Random speckles on cells matching `only`. */
  speckle(r: Rand, density: number, col: Cell, only: Only) {
    for (let i = 0; i < this.c.length; i++) if (only(this.c[i]) && r.chance(density)) this.c[i] = col;
  }
  mirror() {
    for (let y = 0; y < this.h; y++) {
      const row = this.c.slice(y * this.w, (y + 1) * this.w).reverse();
      for (let x = 0; x < this.w; x++) this.c[y * this.w + x] = row[x];
    }
  }
}

// ---------------------------------------------------------------------------
// Shared palettes
// ---------------------------------------------------------------------------

const LEAF = '#46a758';
const STEM = '#7a4a2a';
const CREAM = '#fff6ec';
const CHOC = '#6b3b25';
const CHERRY = '#d6334a';
const SPRINKLES = ['#ff5b5b', '#ffd84d', '#4cb3e6', '#7ddc6a', '#ffffff', '#b57cf2', '#ff9f43'];
const CANDY = ['#ff5b8a', '#ffffff', '#ffd84d', '#4cb3e6', '#7ddc6a', '#b57cf2', '#ff9f43', '#3ec7b0'];

const ADJ = ['Juicy', 'Shiny', 'Sweet', 'Happy', 'Sunny', 'Lucky', 'Fancy', 'Tiny', 'Giant', 'Cozy', 'Royal', 'Dreamy'];

/**
 * Pick up to `n` items whose colors are all clearly different from each other
 * (and from `avoid`), so details survive `tidy` instead of being merged away.
 */
function distinct<T>(r: Rand, pool: readonly T[], n: number, color: (t: T) => string, avoid: string[] = []): T[] {
  const out: T[] = [];
  const shuffled = r.shuffle(pool);
  for (const t of shuffled) {
    if (out.length >= n) break;
    const cols = [...out.map(color), ...avoid];
    if (cols.every((c) => colorDistance(c, color(t)) >= MIN_COLOR_DISTANCE)) out.push(t);
  }
  for (const t of shuffled) if (out.length < Math.min(n, 2) && !out.includes(t)) out.push(t);
  return out;
}

interface Made {
  name: string;
  pix: Pix;
}

type Painter = (r: Rand, S: number) => Made;

// ---------------------------------------------------------------------------
// Archetypes
// ---------------------------------------------------------------------------

const FRUITS = [
  { n: 'Apple', c: '#e5484d', dent: true },
  { n: 'Green Apple', c: '#8bc34a', dent: true },
  { n: 'Golden Apple', c: '#f2c94c', dent: true },
  { n: 'Orange', c: '#f59331', speck: true },
  { n: 'Plum', c: '#7e3f98' },
  { n: 'Peach', c: '#ffa47a', blush: '#f2566b', crease: true },
  { n: 'Tomato', c: '#e8452e', calyx: true },
  { n: 'Lemon', c: '#ffe14d', wide: true },
  { n: 'Lime', c: '#7cc843', wide: true },
  { n: 'Pear', c: '#c5d94a', pear: true, speck: true },
  { n: 'Pomegranate', c: '#b0213a', crown: true },
];

const fruit: Painter = (r, S) => {
  const f = r.pick(FRUITS);
  const p = new Pix(S, S);
  const cx = S / 2 + r.range(-0.5, 0.5);
  const cy = S * 0.58;
  const rx = S * 0.42 * (f.wide ? 1.08 : 1) * r.range(0.9, 1.04);
  const ry = S * 0.39 * (f.wide ? 0.78 : 1) * r.range(0.92, 1.04);
  const body = f.c;
  if (f.pear) {
    p.circle(cx, cy + ry * 0.25, rx * 0.88, body);
    p.circle(cx, cy - ry * 0.45, rx * 0.55, body);
    p.paint((x, y) => Math.abs(x - cx) < rx * 0.6 && y > cy - ry * 0.45 && y < cy + ry * 0.25, body);
  } else {
    p.ellipse(cx, cy, rx, ry, body);
    if (f.wide) {
      p.ellipse(cx - rx, cy, rx * 0.16, ry * 0.25, body);
      p.ellipse(cx + rx, cy, rx * 0.16, ry * 0.25, body);
    }
  }
  const top = f.pear ? cy - ry * 0.45 - rx * 0.55 : cy - ry;
  // crescent shadow on the lower right
  const dark = shade(body, -0.4);
  p.paint((x, y) => ((x - cx + rx * 0.2) / rx) ** 2 + ((y - cy + ry * 0.2) / ry) ** 2 > 1, dark, on(body));
  if (f.blush) p.ellipse(cx + rx * 0.35, cy + ry * 0.1, rx * 0.35, ry * 0.4, f.blush, on(body));
  if (f.speck) p.speckle(r, 0.07, shade(body, 0.45), on(body));
  p.ellipse(cx - rx * 0.42, cy - ry * 0.42, rx * 0.2, ry * 0.13, shade(body, 0.55), on(body));
  if (f.crease) p.line(cx + 1, top + 1, cx + 2, cy, dark, filled);
  if (f.dent) p.ellipse(cx, top, rx * 0.18, ry * 0.12, null);
  if (f.calyx) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + r.range(0, 0.6);
      p.line(cx, top + 1.5, cx + Math.cos(a) * S * 0.14, top + 1.5 + Math.sin(a) * S * 0.07, LEAF);
    }
  } else if (f.crown) {
    p.rect(cx - 1.5, top - S * 0.08, cx + 0.5, top + 1, shade(body, -0.25));
  } else {
    const lean = r.pick([-1, 0, 1]);
    const len = S * r.range(0.1, 0.15);
    p.line(cx, top + 1, cx + lean, top - len, STEM);
    if (r.chance(0.8)) {
      const dir = r.pick([-1, 1]);
      p.ellipse(cx + dir * S * 0.13, top - len * 0.55, S * 0.12, S * 0.055, LEAF);
      if (r.chance(0.3)) p.ellipse(cx - dir * S * 0.1, top - len * 0.4, S * 0.08, S * 0.045, LEAF);
    }
  }
  return { name: `${r.pick(ADJ)} ${f.n}`, pix: p };
};

const BERRIES = [
  { n: 'Strawberry', c: '#e23b4a', seed: '#ffe27a' },
  { n: 'White Strawberry', c: '#fbe1e4', seed: '#e23b4a' },
  { n: 'Golden Berry', c: '#f5b82e', seed: '#fff3c4' },
  { n: 'Raspberry', c: '#d6336c', bumpy: true },
  { n: 'Blackberry', c: '#4b2a5c', bumpy: true },
];

const berry: Painter = (r, S) => {
  const b = r.pick(BERRIES);
  const p = new Pix(S, S);
  const cx = S / 2;
  const y0 = S * 0.2;
  const y1 = S * r.range(0.9, 0.98);
  const half0 = S * r.range(0.36, 0.45);
  const dark = shade(b.c, -0.4);
  for (let y = 0; y < S; y++) {
    const t = (y + 0.5 - y0) / (y1 - y0);
    if (t < 0 || t > 1) continue;
    const half = t < 0.3 ? half0 * Math.sqrt(1 - ((0.3 - t) / 0.3) ** 2 * 0.5) : half0 * (1 - ((t - 0.3) / 0.7) ** 1.5);
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - cx;
      if (Math.abs(dx) <= half) p.set(x, y, dx > half * 0.5 && t > 0.2 ? dark : b.c);
    }
  }
  if (b.bumpy) {
    const hi = shade(b.c, 0.45);
    p.paint((x, y) => Math.floor(y) % 2 === 0 && (Math.floor(x) + (Math.floor(y) % 4 === 0 ? 0 : 1)) % 2 === 0, hi, on(b.c));
  } else {
    const step = S > 18 ? 3 : 2.5;
    let row = 0;
    for (let y = y0 + 3; y < y1 - 1; y += step, row++)
      for (let x = (row % 2) * (step / 2) + 1; x < S; x += step) p.set(x, y, b.seed!, on(b.c, dark));
  }
  const leaves = r.int(3, 6);
  for (let i = 0; i < leaves; i++) {
    const px = cx + (i - (leaves - 1) / 2) * ((half0 * 1.3) / leaves);
    p.ellipse(px, y0 + 0.5, S * 0.08, S * 0.05, LEAF);
  }
  p.rect(cx - 0.5, y0 - S * 0.13, cx + 0.5, y0, shade(LEAF, -0.3));
  return { name: `${r.pick(ADJ)} ${b.n}`, pix: p };
};

const GLAZES = [
  { n: 'Pink', c: '#f17fa8' },
  { n: 'Chocolate', c: CHOC },
  { n: 'Vanilla', c: '#fbf3e0' },
  { n: 'Matcha', c: '#9cc97a' },
  { n: 'Blueberry', c: '#6f7fe0' },
  { n: 'Lemon', c: '#ffe46b' },
  { n: 'Caramel', c: '#e0a04f' },
  { n: 'Ube', c: '#a77bd6' },
];

const donut: Painter = (r, S) => {
  const g = r.pick(GLAZES);
  const p = new Pix(S, S);
  const cx = S / 2;
  const cy = S / 2;
  const R = S * 0.47;
  const hole = R * r.range(0.26, 0.38);
  const dough = r.pick(['#d79a55', '#e6b071', '#c98444']);
  const waves = r.int(5, 9);
  const phase = r.range(0, 6);
  const half = r.chance(0.25);
  p.paint((x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    return d <= R && d >= hole;
  }, dough);
  p.paint((x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    const a = Math.atan2(y - cy, x - cx);
    if (half && y > cy + R * 0.15) return false;
    return d >= hole + 0.8 && d <= R * (0.8 + 0.1 * Math.sin(a * waves + phase));
  }, g.c);
  p.paint((x, y) => x - cx + (y - cy) > R * 0.85, shade(dough, -0.35), on(dough));
  const decor = r.pick(['Sprinkle', 'Drizzle', 'Dotty', 'Glazed']);
  if (decor === 'Sprinkle' || decor === 'Dotty') {
    const cols = distinct(r, SPRINKLES, decor === 'Dotty' ? 1 : r.int(1, 3), (c) => c, [g.c, dough]);
    for (let i = 0; i < p.c.length; i++) if (p.c[i] === g.c && r.chance(decor === 'Dotty' ? 0.08 : 0.12)) p.c[i] = r.pick(cols);
  } else if (decor === 'Drizzle') {
    const col = g.c === CHOC ? '#fbf3e0' : CHOC;
    const n = r.int(3, 5);
    for (let i = 0; i < n; i++) {
      const x0 = S * (0.1 + (0.8 * i) / n);
      p.line(x0, S * 0.15, x0 + S * 0.25, S * 0.85, col, on(g.c));
    }
  }
  return { name: `${g.n} ${decor === 'Glazed' ? 'Glazed' : decor} Donut`, pix: p };
};

const SPONGES = [
  { n: 'Chocolate', c: '#7a4a2a' },
  { n: 'Vanilla', c: '#f2d49b' },
  { n: 'Red Velvet', c: '#c0392b' },
  { n: 'Matcha', c: '#8fbf6a' },
  { n: 'Strawberry', c: '#f5a3b5' },
  { n: 'Lemon', c: '#ffe680' },
  { n: 'Blueberry', c: '#8c9cf0' },
];
const FROSTINGS = [CREAM, '#ffd1e1', CHOC, '#c7f0e0', '#fde6a4', '#d9c8ff'];

const cake: Painter = (r, S) => {
  const sp = r.pick(SPONGES);
  const cream = r.pick(FROSTINGS.filter((c) => colorDistance(c, sp.c) > MIN_COLOR_DISTANCE));
  const frost = r.pick(FROSTINGS.filter((c) => colorDistance(c, sp.c) > MIN_COLOR_DISTANCE));
  const p = new Pix(S, S);
  const tiers = S >= 18 ? r.int(1, 3) : r.int(1, 2);
  const plate = r.chance(0.6);
  const bottom = S - (plate ? 2 : 1);
  const totalH = S * (tiers === 1 ? 0.55 : 0.72);
  const tierH = totalH / tiers;
  let w = S * r.range(0.82, 0.95);
  let yb = bottom;
  for (let t = 0; t < tiers; t++) {
    const x0 = S / 2 - w / 2;
    const x1 = S / 2 + w / 2 - 1;
    const y0 = yb - tierH + 1;
    p.rect(x0, y0, x1, yb, sp.c);
    // cream stripes between sponge layers
    const layers = tierH > 7 ? r.int(2, 3) : 2;
    for (let l = 1; l < layers; l++) p.rect(x0, y0 + (tierH * l) / layers, x1, y0 + (tierH * l) / layers, cream);
    // frosting cap + drips
    p.rect(x0, y0, x1, y0 + (tierH > 6 ? 1 : 0), frost);
    for (let x = Math.round(x0); x <= x1; x++) if (r.chance(0.35)) p.rect(x, y0, x, y0 + r.int(1, 3), frost);
    yb = y0 - 1;
    w *= r.range(0.62, 0.75);
  }
  const top = yb + 1;
  const topping = r.pick(['cherry', 'candles', 'berries', 'none']);
  if (topping === 'cherry') {
    p.circle(S / 2, top - S * 0.06, S * 0.07, CHERRY);
    p.line(S / 2, top - S * 0.12, S / 2 + 2, top - S * 0.22, STEM);
  } else if (topping === 'candles') {
    const n = r.int(1, 3);
    const candle = r.pick(['#4cb3e6', '#ff5b8a', '#7ddc6a']);
    for (let i = 0; i < n; i++) {
      const x = S / 2 + (i - (n - 1) / 2) * 3;
      p.rect(x, top - S * 0.16, x, top - 1, candle);
      p.set(x, top - S * 0.16 - 1, '#ffb547');
    }
  } else if (topping === 'berries') {
    const col = r.pick(['#3a4fb8', CHERRY, '#7a2a80']);
    for (let x = S / 2 - w * 0.6; x < S / 2 + w * 0.6; x += 2.5) p.set(x, top - 1, col);
  }
  if (plate) p.rect(S * 0.04, S - 2, S * 0.96 - 1, S - 2, '#c9d6e3');
  const tierName = tiers === 1 ? 'Layer' : tiers === 2 ? 'Two-Tier' : 'Three-Tier';
  return { name: `${sp.n} ${tierName} Cake`, pix: p };
};

const FLAVORS = [
  { n: 'Strawberry', c: '#f58fb4' },
  { n: 'Mint', c: '#9be3c3' },
  { n: 'Chocolate', c: '#7a4a2a' },
  { n: 'Vanilla', c: '#fbf0d0' },
  { n: 'Blueberry', c: '#8c9cf0' },
  { n: 'Mango', c: '#ffb347' },
  { n: 'Pistachio', c: '#b5d67a' },
  { n: 'Grape', c: '#a066c9' },
];

const iceCream: Painter = (r, S) => {
  const p = new Pix(S, S);
  const cx = S / 2;
  if (r.chance(0.4)) {
    // popsicle
    const fl = distinct(r, FLAVORS, 3, (f) => f.c);
    const x0 = S * 0.27;
    const x1 = S * 0.73 - 1;
    const y0 = S * 0.06;
    const y1 = S * 0.7;
    p.rect(x0, y0 + 1, x1, y1, fl[0].c);
    p.rect(x0 + 1, y0, x1 - 1, y0, fl[0].c);
    let name = `${fl[0].n} Popsicle`;
    const style = r.pick(['stripes', 'dip', 'plain']);
    if (style === 'stripes') {
      const n = Math.min(r.int(2, 3), fl.length);
      for (let i = 1; i < n; i++) p.rect(x0, y0 + ((y1 - y0) * i) / n, x1, y1, fl[i].c, filled);
      name = n === 3 ? 'Rainbow Pop' : `${fl[0].n}-${fl[1].n} Pop`;
    } else if (style === 'dip') {
      const coat = r.pick([CHOC, CREAM, '#f17fa8']);
      const depth = r.range(0.3, 0.5);
      const ph = r.range(0, 6);
      p.paint((x, y) => y < y0 + (y1 - y0) * depth + Math.sin(x * 1.3 + ph) * 0.9, coat, filled);
      if (r.chance(0.5)) p.speckle(r, 0.12, r.pick(SPRINKLES.filter((c) => c !== coat)), on(coat));
      name = `Dipped ${fl[0].n} Pop`;
    }
    if (r.chance(0.5)) p.circle(x1 + 1, y0 + 1, S * 0.13, null);
    // The stick must not blend into the pop, or `tidy` merges them and the
    // level can end up a single colour.
    const used = [...new Set(p.c.filter((c): c is string => c !== null))];
    const stick =
      ['#e2c08d', '#8a5a2b', '#fff3e0', '#c98444'].find((s) => used.every((c) => colorDistance(c, s) >= MIN_COLOR_DISTANCE)) ??
      '#8a5a2b';
    p.rect(cx - 1, y1 + 1, cx, S * 0.97, stick);
    return { name, pix: p };
  }
  // cone with stacked scoops
  let scoops = S >= 16 ? r.int(1, 3) : r.int(1, 2);
  const coneTop = S * 0.58;
  const coneHalf = S * 0.22;
  const cone = '#e9b86a';
  p.paint((x, y) => {
    const t = (y - coneTop) / (S - coneTop);
    return t >= 0 && t <= 1 && Math.abs(x - cx) <= coneHalf * (1 - t) + 0.4;
  }, cone);
  p.paint(
    (x, y) => (Math.floor(x) + Math.floor(y)) % 3 === 0 || (Math.floor(x) - Math.floor(y) + 99) % 3 === 0,
    '#a8682a',
    on(cone),
  );
  const fl = distinct(r, FLAVORS, scoops, (f) => f.c);
  scoops = fl.length;
  const rs = Math.min(S * 0.24, (coneTop - 1) / (scoops * 1.55 + 0.2));
  let y = coneTop - rs * 0.55;
  for (let i = 0; i < scoops; i++) {
    const sx = cx + r.range(-1, 1);
    p.ellipse(sx, y, rs * 1.05, rs * 0.85, fl[i].c);
    for (let k = 0; k < 3; k++) {
      const dx = sx + r.range(-rs * 0.8, rs * 0.8);
      p.rect(dx, y + rs * 0.6, dx, y + rs * 0.6 + r.int(1, 2), fl[i].c);
    }
    p.ellipse(sx - rs * 0.4, y - rs * 0.35, rs * 0.25, rs * 0.15, shade(fl[i].c, 0.5), on(fl[i].c));
    y -= rs * 1.45;
  }
  const topY = y + rs * 1.45 - rs * 0.85;
  const top = r.pick(['cherry', 'chips', 'sprinkles', 'none']);
  if (top === 'cherry') {
    p.circle(cx, topY, S * 0.065, CHERRY);
    p.line(cx, topY - 1, cx + 2, topY - S * 0.1, STEM);
  } else if (top === 'chips') p.speckle(r, 0.1, CHOC, on(fl[scoops - 1].c));
  else if (top === 'sprinkles') p.speckle(r, 0.12, r.pick(SPRINKLES), on(fl[scoops - 1].c));
  const name = scoops === 1 ? `${fl[0].n} Cone` : scoops === 2 ? `${fl[1].n} & ${fl[0].n} Cone` : `Triple Scoop ${fl[2].n}`;
  return { name, pix: p };
};

type Layer = { n: string; h: number; draw: (p: Pix, y0: number, y1: number, x0: number, x1: number, r: Rand) => void };

const FILLINGS: Layer[] = [
  {
    n: 'Lettuce',
    h: 2,
    draw: (p, y0, y1, x0, x1) => {
      p.rect(x0 - 1, y0 + 1, x1 + 1, y1, '#5cbf4a');
      for (let x = x0 - 1; x <= x1 + 1; x += 2) p.set(x, y0, '#5cbf4a');
    },
  },
  {
    n: 'Cheese',
    h: 1,
    draw: (p, y0, y1, x0, x1, r) => {
      p.rect(x0, y0, x1, y1, '#ffcc33');
      for (let i = 0; i < 3; i++) {
        const x = r.int(Math.round(x0) + 1, Math.round(x1) - 1);
        p.rect(x, y1 + 1, x, y1 + 2, '#ffcc33');
      }
    },
  },
  { n: 'Beef', h: 3, draw: (p, y0, y1, x0, x1) => p.rect(x0, y0, x1, y1, '#6b3a22') },
  { n: 'Tomato', h: 2, draw: (p, y0, y1, x0, x1) => p.rect(x0 + 1, y0, x1 - 1, y1, '#e5484d') },
  { n: 'Onion', h: 1, draw: (p, y0, y1, x0, x1) => p.rect(x0 + 1, y0, x1 - 1, y1, '#b57cf2') },
  {
    n: 'Bacon',
    h: 2,
    draw: (p, y0, y1, x0, x1) => {
      p.rect(x0 - 1, y0, x1 + 1, y1, '#c94b4b');
      for (let x = x0; x <= x1; x += 3) p.set(x, y0 + ((x / 3) % 2 ? 0 : 1), '#f3b0a0');
    },
  },
  {
    n: 'Egg',
    h: 2,
    draw: (p, y0, y1, x0, x1) => {
      p.rect(x0, y0, x1, y1, '#f7f3ea');
      p.rect((x0 + x1) / 2 - 1, y0, (x0 + x1) / 2 + 1, y1, '#f5b82e');
    },
  },
  {
    n: 'Pickle',
    h: 1,
    draw: (p, y0, y1, x0, x1) => {
      for (let x = x0 + 1; x <= x1 - 1; x += 3) p.rect(x, y0, x + 1, y1, '#7fae3a');
    },
  },
];

const stack: Painter = (r, S) => {
  const p = new Pix(S, S);
  const unit = Math.max(1, Math.round(S / 16));
  if (r.chance(0.3)) {
    // pancakes
    const n = Math.min(r.int(3, 6), Math.floor((S * 0.6) / (2 * unit)));
    const cake = '#e7b56a';
    const edge = '#b9783a';
    let y = S - 2;
    p.rect(S * 0.05, S - 1, S * 0.95 - 1, S - 1, '#c9d6e3');
    for (let i = 0; i < n; i++) {
      const w = S * r.range(0.72, 0.82);
      const x0 = S / 2 - w / 2 + r.range(-0.6, 0.6);
      p.rect(x0, y - 2 * unit + 1, x0 + w - 1, y, cake);
      p.rect(x0, y, x0 + w - 1, y, edge);
      y -= 2 * unit;
    }
    const syrup = r.pick(['#8a4a1e', '#c2185b', '#e0a04f']);
    p.rect(S * 0.3, y, S * 0.7, y + unit, syrup, filled);
    for (let i = 0; i < 4; i++) {
      const x = r.pick([S * 0.15, S * 0.22, S * 0.78, S * 0.84]) + r.range(-1, 1);
      p.rect(x, y + 1, x, y + r.int(3, 6), syrup, filled);
    }
    p.rect(S / 2 - 1.5, y - 1, S / 2 + 1, y, '#fff1a8');
    const berry = r.chance(0.6) ? r.pick(['#3a4fb8', CHERRY]) : null;
    if (berry) for (let i = 0; i < 3; i++) p.set(S / 2 + (i - 1) * 3, y - 2, berry);
    return {
      name: berry ? `Berry Pancake Stack` : `${['', '', '', 'Triple', 'Quad', 'Five', 'Six'][n]} Pancakes`.trim(),
      pix: p,
    };
  }
  // burger
  const bun = r.pick(['#e0a04f', '#c98444', '#3b2a20']);
  const W = S * r.range(0.78, 0.9);
  const x0 = S / 2 - W / 2;
  const x1 = S / 2 + W / 2 - 1;
  const budget = Math.floor((S * 0.95 - S * 0.25 - S * 0.12) / unit);
  const fills: Layer[] = [];
  let used = 0;
  const want = r.int(2, 5);
  while (fills.length < want) {
    const f = r.pick(FILLINGS);
    if (used + f.h > budget) break;
    if (fills[fills.length - 1]?.n === f.n && f.n !== 'Beef') continue;
    fills.push(f);
    used += f.h;
  }
  if (!fills.some((f) => f.n === 'Beef') && used + 3 <= budget && r.chance(0.7)) fills.splice(1, 0, FILLINGS[2]);
  const topH = Math.round(S * 0.22);
  const total = topH + fills.reduce((a, f) => a + f.h * unit, 0) + Math.round(S * 0.12);
  let y = Math.max(1, Math.round((S - total) / 2));
  p.ellipse(S / 2, y + topH, W / 2, topH, bun);
  p.rect(x0, y + topH, x1, S, null);
  if (bun !== '#3b2a20' || r.chance(0.5)) p.speckle(r, 0.1, '#fff3d6', on(bun));
  y += topH;
  for (const f of fills) {
    f.draw(p, y, y + f.h * unit - 1, x0, x1, r);
    y += f.h * unit;
  }
  p.rect(x0, y, x1, y + Math.round(S * 0.12) - 1, bun);
  p.set(x0, y + Math.round(S * 0.12) - 1, null);
  p.set(x1, y + Math.round(S * 0.12) - 1, null);
  const beef = fills.filter((f) => f.n === 'Beef').length;
  const star = fills.find((f) => f.n !== 'Beef' && f.n !== 'Lettuce')?.n ?? 'Classic';
  return { name: `${beef >= 2 ? 'Double ' : ''}${star} ${beef ? 'Burger' : 'Veggie Stack'}`, pix: p };
};

const FISH = [
  { n: 'Salmon', c: '#f7864a' },
  { n: 'Tuna', c: '#d6334a' },
  { n: 'Cucumber', c: '#7cc843' },
  { n: 'Avocado', c: '#c3df7a' },
  { n: 'Tamago', c: '#ffd84d' },
  { n: 'Crab', c: '#ff8a80' },
];
const NORI = '#2f3b33';
const RICE = '#f6f4ef';

const sushi: Painter = (r, S) => {
  const p = new Pix(S, S);
  const cx = S / 2;
  const cy = S / 2;
  if (r.chance(0.35)) {
    // nigiri, side view
    const f = r.pick(FISH.filter((x) => x.n !== 'Cucumber'));
    const W = S * r.range(0.72, 0.94);
    const x0 = cx - W / 2;
    const riceH = S * r.range(0.15, 0.24);
    const fishH = S * r.range(0.1, 0.17);
    const fishY = cy - S * r.range(0.02, 0.1);
    p.ellipse(cx, fishY + riceH * 0.9, W / 2 - r.range(0, 1.5), riceH, RICE);
    p.ellipse(cx + r.range(-1, 1), fishY, W / 2 + r.range(0, 1.5), fishH, f.c);
    p.rect(0, fishY + 1, S, S, null, on(f.c));
    const stripes = r.int(2, 6);
    const tilt = r.range(0.03, 0.12) * S;
    for (let i = 1; i <= stripes; i++) {
      const x = x0 + (W * i) / (stripes + 1);
      p.line(x, fishY - fishH, x + tilt, fishY, shade(f.c, 0.5), on(f.c));
    }
    let name = `${f.n} Nigiri`;
    if (r.chance(0.5)) {
      const bw = S * r.range(0.06, 0.14);
      p.rect(cx - bw, fishY - fishH * 0.5, cx + bw, fishY + riceH * 1.6, NORI, filled);
      name = `Wrapped ${f.n} Nigiri`;
    }
    const garnish = r.pick([null, '#ff7043', '#7cc843', '#f7f3ea']);
    if (garnish) {
      // Sit each dot on the top edge of the fish itself, never in the air above it.
      for (let x = cx - W * 0.3; x < cx + W * 0.3; x += r.range(1.5, 3)) {
        const col = Math.floor(x);
        for (let y = 0; y < S; y++)
          if (p.get(col, y) === f.c) {
            p.set(col, y, garnish);
            break;
          }
      }
      name = garnish === '#ff7043' ? `${f.n} & Roe Nigiri` : garnish === '#7cc843' ? `Scallion ${f.n} Nigiri` : name;
    }
    return { name, pix: p };
  }
  const R = S * 0.47;
  const inside = r.chance(0.35);
  p.circle(cx, cy, R, inside ? RICE : NORI);
  p.circle(cx, cy, R - (inside ? 0 : unitRing(S)), RICE);
  if (inside) {
    p.speckle(r, 0.1, '#e9d9a6', on(RICE));
    p.paint((x, y) => Math.abs(Math.hypot(x - cx, y - cy) - R * 0.55) < 0.6, NORI);
  }
  const fills = r.sample(FISH, r.int(1, 3));
  const rr = R * (inside ? 0.45 : 0.5);
  fills.forEach((f, i) => {
    const a = (i / fills.length) * Math.PI * 2 + r.range(0, 1);
    const d = fills.length === 1 ? 0 : rr * 0.45;
    p.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr * r.range(0.45, 0.7), rr * r.range(0.35, 0.6), f.c, on(RICE));
  });
  if (!inside && r.chance(0.4)) p.speckle(r, 0.06, '#ff7043', on(RICE));
  const name = inside ? 'Inside-Out Roll' : fills.length === 3 ? 'Rainbow Roll' : `${fills.map((f) => f.n).join(' ')} Maki`;
  return { name, pix: p };
};

function unitRing(S: number) {
  return S >= 18 ? 2 : 1.2;
}

const candy: Painter = (r, S) => {
  const p = new Pix(S, S);
  const cols = distinct(r, CANDY, r.int(2, 3), (c) => c);
  const cx = S / 2;
  if (r.chance(0.6)) {
    // swirl lollipop
    const cy = S * 0.4;
    const R = S * 0.37;
    const arms = r.int(1, 3);
    const spacing = r.range(2.5, 4);
    const dir = r.pick([-1, 1]);
    p.paint((x, y) => Math.hypot(x - cx, y - cy) <= R, cols[0]);
    p.paint(
      (x, y) => {
        const a = (Math.atan2(y - cy, x - cx) * dir) / (Math.PI * 2);
        const d = Math.hypot(x - cx, y - cy);
        return Math.floor((a * arms + d / spacing) * 2 + 1000) % cols.length !== 0;
      },
      null,
      on(cols[0]),
    );
    // refill bands with the other colors
    p.paint((x, y) => {
      const a = (Math.atan2(y - cy, x - cx) * dir) / (Math.PI * 2);
      const d = Math.hypot(x - cx, y - cy);
      return d <= R && Math.floor((a * arms + d / spacing) * 2 + 1000) % cols.length === 1;
    }, cols[1]);
    if (cols[2])
      p.paint((x, y) => {
        const a = (Math.atan2(y - cy, x - cx) * dir) / (Math.PI * 2);
        const d = Math.hypot(x - cx, y - cy);
        return d <= R && Math.floor((a * arms + d / spacing) * 2 + 1000) % cols.length === 2;
      }, cols[2]);
    p.rect(cx - 0.5, cy + R, cx + 0.5, S - 1, '#efe2cf');
    if (r.chance(0.4)) {
      const bow = r.pick(['#ff5b5b', '#4cb3e6', '#7ddc6a']);
      p.ellipse(cx - 2, cy + R + 2, 2, 1.2, bow);
      p.ellipse(cx + 2, cy + R + 2, 2, 1.2, bow);
    }
    return { name: cols.length === 3 ? 'Rainbow Lollipop' : 'Swirl Lollipop', pix: p };
  }
  // wrapped candy
  const cy = S / 2 + r.range(-1, 1);
  const rx = S * r.range(0.24, 0.3);
  const ry = S * r.range(0.18, 0.25);
  const endLen = S * r.range(0.14, 0.24);
  const flare = r.range(0.5, 1.1);
  p.ellipse(cx, cy, rx, ry, cols[0]);
  for (const s of [-1, 1]) {
    p.paint((x, y) => {
      const t = (x - cx) * s - rx * 0.8;
      return t >= 0 && t <= endLen && Math.abs(y - cy) <= 1 + t * flare;
    }, cols[1]);
  }
  const pattern = r.pick(['diag', 'bands', 'dots', 'zigzag'] as const);
  const period = r.range(2, 3.5);
  const pc = cols[2] ?? cols[1];
  p.paint(
    (x, y) =>
      pattern === 'diag'
        ? Math.floor((x + y) / period) % 2 === 0
        : pattern === 'bands'
          ? Math.floor(x / period) % 2 === 0
          : pattern === 'dots'
            ? Math.floor(x) % 3 === 0 && Math.floor(y) % 3 === 0
            : Math.floor((x + Math.abs((y % 4) - 2)) / period) % 2 === 0,
    pc,
    on(cols[0]),
  );
  const names = { diag: 'Striped Candy', bands: 'Banded Candy', dots: 'Polka Candy', zigzag: 'Zigzag Candy' };
  return { name: names[pattern], pix: p };
};

const DRINKS = [
  { n: 'Strawberry Milkshake', c: ['#f58fb4'], cream: true },
  { n: 'Chocolate Shake', c: ['#7a4a2a'], cream: true },
  { n: 'Boba Tea', c: ['#d9b38c'], boba: true },
  { n: 'Taro Boba', c: ['#b79ad9'], boba: true },
  { n: 'Lemonade', c: ['#ffe46b'], ice: true, slice: '#ffd23f' },
  { n: 'Sunset Juice', c: ['#ff7a3d', '#ffc23d', '#e5484d'] },
  { n: 'Blue Soda', c: ['#4cb3e6'], bubbles: true },
  { n: 'Matcha Latte', c: ['#8fbf6a', '#fbf3e0'] },
  { n: 'Berry Smoothie', c: ['#a3326a', '#e85d9a'], cream: true },
];

const drink: Painter = (r, S) => {
  const d = r.pick(DRINKS);
  const p = new Pix(S, S);
  const cx = S / 2;
  const yTop = S * 0.24;
  const yBot = S - 1;
  const topHalf = S * 0.36;
  const botHalf = S * r.range(0.24, 0.3);
  const glass = '#cfe8f5';
  const inGlass = (x: number, y: number, inset: number) => {
    const t = (y - yTop) / (yBot - yTop);
    return t >= 0 && y <= yBot - inset + 0.5 && Math.abs(x - cx) <= topHalf + (botHalf - topHalf) * t - inset;
  };
  p.paint((x, y) => inGlass(x, y, 0), glass);
  const fill = yTop + S * r.range(0.05, 0.12);
  const bands = d.c.length;
  p.paint((x, y) => inGlass(x, y, 1) && y > fill, d.c[0]);
  for (let i = 1; i < bands; i++) {
    const yb = fill + ((yBot - fill) * i) / bands;
    p.paint((x, y) => inGlass(x, y, 1) && y > yb, d.c[i]);
  }
  if (d.boba) p.paint((x, y) => inGlass(x, y, 1) && y > yBot - S * 0.2 && (Math.floor(x) + Math.floor(y)) % 2 === 0, '#3b2a20');
  if (d.bubbles) p.speckle(r, 0.07, shade(d.c[0], 0.6), on(d.c[0]));
  if (d.ice) {
    for (let i = 0; i < 2; i++) {
      const x = cx + r.range(-S * 0.18, S * 0.1);
      const y = fill + S * r.range(0.08, 0.35);
      p.rect(x, y, x + 2, y + 2, '#f4fbff', on(d.c[0]));
    }
  }
  if (d.cream) {
    for (let i = -2; i <= 2; i++) p.circle(cx + i * topHalf * 0.38, yTop, S * 0.1, CREAM);
    p.circle(cx, yTop - S * 0.12, S * 0.08, CREAM);
    p.circle(cx + 1, yTop - S * 0.21, S * 0.06, CHERRY);
  }
  const straw = r.pick(['#ff5b5b', '#4cb3e6', '#7ddc6a', '#ffb547']);
  const sx = cx + r.range(-S * 0.08, S * 0.08);
  p.line(sx, fill + S * 0.1, sx + S * 0.18, S * 0.02, straw);
  p.line(sx + 1, fill + S * 0.1, sx + S * 0.18 + 1, S * 0.02, straw);
  if (d.slice) {
    p.circle(cx + topHalf, yTop + 1, S * 0.12, d.slice);
    p.circle(cx + topHalf, yTop + 1, S * 0.06, '#fff6c2');
  }
  return { name: d.n, pix: p };
};

const PIES = [
  { n: 'Cherry', c: '#c0392b' },
  { n: 'Blueberry', c: '#4a5fd1' },
  { n: 'Apple', c: '#f7e08a' },
  { n: 'Pumpkin', c: '#e07b39' },
];
const TOPPINGS = [
  { n: 'Pepperoni', c: '#b83a30', size: 0.07 },
  { n: 'Olive', c: '#2a2230', size: 0.04 },
  { n: 'Basil', c: '#3f9d4b', size: 0.05 },
  { n: 'Mushroom', c: '#e8d9c0', size: 0.05 },
  { n: 'Pepper', c: '#7cc843', size: 0.045 },
];

const round: Painter = (r, S) => {
  const p = new Pix(S, S);
  const cx = S / 2;
  const cy = S / 2;
  const R = S * 0.48;
  const kind = r.pick(['pizza', 'pie', 'cookie']);
  if (kind === 'pizza') {
    const crust = '#c98a3e';
    p.circle(cx, cy, R, crust);
    p.circle(cx, cy, R - unitRing(S) - 0.3, '#d1453b');
    p.circle(cx, cy, R - unitRing(S) - 1.2, '#ffd166');
    const tops = r.sample(TOPPINGS, r.int(1, 3));
    const pts: [number, number][] = [];
    for (let tries = 0; tries < 200 && pts.length < 10; tries++) {
      const a = r.range(0, Math.PI * 2);
      const d = Math.sqrt(r.f()) * (R - 4);
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      if (pts.every(([px, py]) => Math.hypot(px - x, py - y) > S * 0.16)) pts.push([x, y]);
    }
    pts.forEach(([x, y], i) => {
      const t = tops[i % tops.length];
      p.circle(x, y, Math.max(1, S * t.size + 0.4), t.c, on('#ffd166'));
    });
    if (r.chance(0.4)) {
      const cuts = r.pick([4, 6, 8]);
      const off = r.range(0, 1);
      for (let i = 0; i < cuts; i++) {
        const a = ((i + off) / cuts) * Math.PI * 2;
        p.line(cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R, null);
      }
    }
    const missing = r.chance(0.35);
    if (missing) cutSector(p, r, cx, cy, R);
    return { name: `${tops.map((t) => t.n).join(' & ')} Pizza${missing ? ' (minus one)' : ''}`, pix: p };
  }
  if (kind === 'pie') {
    const f = r.pick(PIES);
    const crusts = ['#d9a15b', '#c98444', '#e6b878', '#9a6233'].filter((c) => colorDistance(c, f.c) >= MIN_COLOR_DISTANCE);
    const crust = r.pick(crusts.length ? crusts : ['#9a6233']);
    const k = r.int(8, 18);
    const amp = r.range(0.03, 0.08);
    const ph = r.range(0, 6);
    p.paint((x, y) => Math.hypot(x - cx, y - cy) <= R * (1 - amp + amp * Math.sin(Math.atan2(y - cy, x - cx) * k + ph)), crust);
    p.circle(cx, cy, R - unitRing(S) - r.range(0.3, 1.2), f.c);
    const top = r.pick(['lattice', 'diagonal', 'vents', 'crumble'] as const);
    const gap = r.int(3, 5);
    const ox = r.int(0, gap - 1);
    const oy = r.int(0, gap - 1);
    if (top === 'lattice')
      p.paint((x, y) => (Math.floor(x) + ox) % gap === 0 || (Math.floor(y) + oy) % gap === 0, crust, on(f.c));
    else if (top === 'diagonal')
      p.paint(
        (x, y) => (Math.floor(x) + Math.floor(y) + ox) % gap === 0 || (Math.floor(x) - Math.floor(y) + 99 + oy) % gap === 0,
        crust,
        on(f.c),
      );
    else if (top === 'vents') {
      p.circle(cx, cy, R - unitRing(S) - 1, crust, on(f.c));
      const n = r.int(3, 6);
      const a0 = r.range(0, 6);
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2;
        p.line(cx + Math.cos(a) * 1.5, cy + Math.sin(a) * 1.5, cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5, f.c);
      }
    } else p.speckle(r, r.range(0.25, 0.45), crust, on(f.c));
    const missing = r.chance(0.35);
    if (missing) cutSector(p, r, cx, cy, R);
    const style = { lattice: 'Lattice', diagonal: 'Criss-Cross', vents: 'Covered', crumble: 'Crumble' }[top];
    return { name: `${f.n} ${style} Pie`, pix: p };
  }
  const dough = r.pick(['#d9a066', '#6b3b25', '#f2d49b']);
  const chip = dough === '#6b3b25' ? '#fbf3e0' : r.chance(0.7) ? '#4a2a18' : r.pick(SPRINKLES);
  const k = r.int(6, 11);
  const ph = r.range(0, 6);
  p.paint((x, y) => Math.hypot(x - cx, y - cy) <= R * (0.9 + 0.08 * Math.sin(Math.atan2(y - cy, x - cx) * k + ph)), dough);
  p.paint((x, y) => x - cx + (y - cy) > R * 0.95, shade(dough, dough === '#6b3b25' ? 0.35 : -0.35), on(dough));
  for (let i = 0; i < S * 0.6; i++) {
    const a = r.range(0, Math.PI * 2);
    const d = Math.sqrt(r.f()) * (R - 3);
    p.rect(
      cx + Math.cos(a) * d,
      cy + Math.sin(a) * d,
      cx + Math.cos(a) * d + (S > 18 ? 1 : 0),
      cy + Math.sin(a) * d,
      chip,
      on(dough),
    );
  }
  const name = dough === '#6b3b25' ? 'Double Choc Cookie' : chip === '#4a2a18' ? 'Choc Chip Cookie' : 'Sprinkle Cookie';
  return { name, pix: p };
};

const CITRUS = [
  { n: 'Orange', rind: '#e8771e', flesh: '#ffa33d' },
  { n: 'Lemon', rind: '#d9a81e', flesh: '#ffd93d' },
  { n: 'Lime', rind: '#3f9d3f', flesh: '#b5e36a' },
  { n: 'Grapefruit', rind: '#f08a4b', flesh: '#ff6f7d' },
  { n: 'Blood Orange', rind: '#d9542b', flesh: '#b0213a' },
];

const slice: Painter = (r, S) => {
  const p = new Pix(S, S);
  const cx = S / 2;
  const kind = r.pick(['citrus', 'kiwi', 'melon']);
  // Shape of the cut: a full round, a half moon, or a narrow wedge.
  const shape = r.pick(['round', 'half', 'wedge'] as const);
  let spread = r.range(0.45, 0.75); // wedge half-angle (radians)
  let turn = r.range(-0.4, 0.4);
  const R = S * r.range(0.42, 0.48);
  const cy = shape === 'round' ? S / 2 : S * 0.12;
  const R2 = shape === 'wedge' ? S * 0.86 : R;
  if (shape === 'wedge') {
    // Keep the whole wedge (rind included) inside the canvas: its widest point
    // is R2·sin(spread + |turn|) from the centre line, which must stay < S/2 - 1.
    const maxAngle = Math.asin(Math.min(1, (S / 2 - 1) / R2));
    spread = Math.min(spread, maxAngle);
    const room = maxAngle - spread;
    turn = Math.max(-room, Math.min(room, turn));
  }
  const inShape = (x: number, y: number, inset: number) => {
    const d = Math.hypot(x - cx, y - cy);
    if (d > R2 - inset) return false;
    if (shape === 'round') return true;
    if (shape === 'half') return y >= cy + inset * 0.5;
    const a = Math.atan2(y - cy, x - cx) - Math.PI / 2 - turn;
    return Math.abs(a) <= spread - inset / Math.max(d, 1);
  };
  const rind = r.chance(0.5) ? 1.2 : 2;
  const suffix = { round: 'Round', half: 'Half', wedge: 'Wedge' }[shape];
  if (kind === 'melon') {
    const m = r.pick([
      { n: 'Watermelon', rind: '#2f8a3e', pith: '#bfe39a', flesh: '#ef4f5f', seed: '#2a2230' },
      { n: 'Yellow Watermelon', rind: '#2f8a3e', pith: '#e9f5c7', flesh: '#ffd84d', seed: '#2a2230' },
      { n: 'Cantaloupe', rind: '#8c9a5b', pith: '#d6e6a8', flesh: '#ffa45c', seed: '#7a4a2a' },
      { n: 'Honeydew', rind: '#5f8f2e', pith: '#f1f7d0', flesh: '#b7e07a', seed: '#8a6a3a' },
    ]);
    p.paint((x, y) => inShape(x, y, 0), m.rind);
    p.paint((x, y) => inShape(x, y, rind), m.pith);
    p.paint((x, y) => inShape(x, y, rind + 1.2), m.flesh);
    const seeds = Math.round(S * r.range(0.3, 0.9));
    for (let i = 0; i < seeds; i++) {
      const x = r.range(0, S);
      const y = r.range(0, S);
      p.rect(x, y, x, y + (S > 18 && r.chance(0.5) ? 1 : 0), m.seed, on(m.flesh));
    }
    if (r.chance(0.3)) p.speckle(r, 0.05, shade(m.flesh, 0.4), on(m.flesh));
    return { name: `${m.n} ${suffix}`, pix: p };
  }
  if (kind === 'kiwi') {
    const gold = r.chance(0.3);
    const flesh = gold ? '#ffd23f' : '#8bc34a';
    p.paint((x, y) => inShape(x, y, 0), '#8a6a3a');
    p.paint((x, y) => inShape(x, y, 1), flesh);
    const ccy = shape === 'round' ? cy : cy + R * 0.15;
    p.ellipse(cx, ccy, R * r.range(0.22, 0.36), R * r.range(0.16, 0.26), '#f6f9e0', on(flesh));
    const n = r.int(9, 18);
    const ring = r.range(0.38, 0.55);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r.range(-0.1, 0.1);
      p.set(cx + Math.cos(a) * R * ring, ccy + Math.sin(a) * R * ring * 0.85, '#2a2230', on(flesh));
    }
    p.speckle(r, r.range(0.05, 0.2), shade(flesh, 0.4), on(flesh));
    return { name: `${gold ? 'Golden ' : ''}Kiwi ${suffix}`, pix: p };
  }
  const c = r.pick(CITRUS);
  const pith = '#fff4d6';
  p.paint((x, y) => inShape(x, y, 0), c.rind);
  p.paint((x, y) => inShape(x, y, rind), pith);
  p.paint((x, y) => inShape(x, y, rind + 1), c.flesh);
  const seg = r.int(7, 13);
  const off = r.range(0, 1);
  for (let i = 0; i < seg; i++) {
    const a = ((i + off) / seg) * Math.PI * 2;
    p.line(cx, cy, cx + Math.cos(a) * R2, cy + Math.sin(a) * R2, pith, on(c.flesh));
  }
  p.circle(cx, cy, r.range(1, 2), pith, filled);
  if (r.chance(0.6)) p.speckle(r, r.range(0.05, 0.12), shade(c.flesh, 0.45), on(c.flesh));
  return { name: `${c.n} ${suffix}`, pix: p };
};

/** Remove one slice (a pie/pizza wedge) – someone already had a bite! */
function cutSector(p: Pix, r: Rand, cx: number, cy: number, R: number) {
  const a0 = r.range(0, Math.PI * 2);
  const w = r.range(0.5, 1);
  p.paint((x, y) => {
    let a = Math.atan2(y - cy, x - cx) - a0;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    return Math.abs(a) < w / 2 && Math.hypot(x - cx, y - cy) <= R + 1;
  }, null);
}

/** Take one or two round bites out of the edge of any food. */
function biteMarks(p: Pix, r: Rand) {
  const edge: [number, number][] = [];
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++)
      if (p.get(x, y) && (!p.get(x - 1, y) || !p.get(x + 1, y) || !p.get(x, y - 1) || !p.get(x, y + 1))) edge.push([x, y]);
  if (edge.length < 20) return;
  const n = r.int(1, 2);
  const rad = Math.max(1.6, Math.min(p.w, p.h) * r.range(0.07, 0.12));
  for (let i = 0; i < n; i++) {
    const [x, y] = r.pick(edge);
    // a "bite" is a few overlapping circles, like teeth marks
    for (let k = -1; k <= 1; k++) p.circle(x + 0.5 + k * rad * 0.7, y + 0.5, rad, null);
  }
}

/** `bite`: whether a random bite mark may be taken out of the picture. */
export const ARCHETYPES: { id: string; paint: Painter; bite: boolean }[] = [
  { id: 'fruit', paint: fruit, bite: true },
  { id: 'berry', paint: berry, bite: true },
  { id: 'donut', paint: donut, bite: true },
  { id: 'cake', paint: cake, bite: true },
  { id: 'iceCream', paint: iceCream, bite: false },
  { id: 'stack', paint: stack, bite: true },
  { id: 'sushi', paint: sushi, bite: true },
  { id: 'candy', paint: candy, bite: false },
  { id: 'drink', paint: drink, bite: false },
  { id: 'round', paint: round, bite: true },
  { id: 'slice', paint: slice, bite: true },
];

// ---------------------------------------------------------------------------
// Post-processing
// ---------------------------------------------------------------------------

/**
 * Make the picture playable:
 *  - merge colors that are too similar to tell apart,
 *  - fold tiny specks (1–2 pixels) into their nearest color,
 *  - cap the number of colors.
 */
export function tidy(p: Pix, maxColors: number) {
  for (;;) {
    const counts = new Map<string, number>();
    for (const c of p.c) if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
    const cols = [...counts.keys()];
    if (cols.length <= 1) return;
    let best: [string, string, number] | null = null;
    for (let i = 0; i < cols.length; i++)
      for (let j = i + 1; j < cols.length; j++) {
        const d = colorDistance(cols[i], cols[j]);
        if (!best || d < best[2]) best = [cols[i], cols[j], d];
      }
    const tiny = cols.find((c) => counts.get(c)! <= 2);
    let from: string | null = null;
    let to: string | null = null;
    if (best && (best[2] < MIN_COLOR_DISTANCE || cols.length > maxColors)) {
      const [a, b] = best;
      [from, to] = counts.get(a)! < counts.get(b)! ? [a, b] : [b, a];
    } else if (tiny) {
      from = tiny;
      to = cols.filter((c) => c !== tiny).reduce((x, y) => (colorDistance(tiny, x) < colorDistance(tiny, y) ? x : y));
    }
    if (!from || !to) return;
    for (let i = 0; i < p.c.length; i++) if (p.c[i] === from) p.c[i] = to;
  }
}

const KEYS = 'abcdefghijklmnopqrstuvwxyz';

/** Crop to content and convert to the Sprite text format used by hand-drawn art. */
export function toSprite(p: Pix, name: string): Sprite {
  let minX = p.w;
  let minY = p.h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++)
      if (p.get(x, y)) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
  const palette: Record<string, string> = {};
  const keyOf = new Map<string, string>();
  const rows: string[] = [];
  for (let y = minY; y <= maxY; y++) {
    let row = '';
    for (let x = minX; x <= maxX; x++) {
      const c = p.get(x, y);
      if (!c) {
        row += '.';
        continue;
      }
      if (!keyOf.has(c)) {
        const k = KEYS[keyOf.size];
        keyOf.set(c, k);
        palette[k] = c;
      }
      row += keyOf.get(c);
    }
    rows.push(row);
  }
  return { name, palette, rows };
}

export interface GenOptions {
  seed: number;
  archetype: string;
  size: number;
  maxColors: number;
}

export function generateFood(o: GenOptions): Sprite {
  const r = new Rand(o.seed);
  const a = ARCHETYPES.find((x) => x.id === o.archetype) ?? ARCHETYPES[0];
  const { name, pix } = a.paint(r, o.size);
  if (r.chance(0.5)) pix.mirror();
  const bitten = a.bite && o.size >= 14 && r.chance(0.2);
  if (bitten) biteMarks(pix, r);
  tidy(pix, o.maxColors);
  return toSprite(pix, bitten ? `Nibbled ${name}` : name);
}
