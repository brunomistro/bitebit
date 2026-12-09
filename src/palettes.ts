/** Picker order. Each id has a [data-palette] token block in styles.css. */
export const PALETTES = [
  { id: 'matcha', name: 'Matcha', dark: false },
  { id: 'berry', name: 'Berry', dark: false },
  { id: 'tide', name: 'Tide', dark: false },
  { id: 'espresso', name: 'Espresso', dark: true },
  { id: 'mono', name: 'Mono', dark: true },
] as const;

export type PaletteId = (typeof PALETTES)[number]['id'];

export const DEFAULT_PALETTE: PaletteId = 'matcha';

export const isPalette = (v: unknown): v is PaletteId => PALETTES.some((p) => p.id === v);

/** Swap the app's tokens; the browser chrome color follows the page background. */
export function applyPalette(id: PaletteId) {
  const root = document.documentElement;
  root.dataset.palette = id;
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', bg);
}
