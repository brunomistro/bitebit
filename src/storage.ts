import { DEFAULT_PALETTE, isPalette, type PaletteId } from './palettes';

// Tiny wrapper around localStorage that never throws (private mode, blocked storage…).
const KEY = 'bitebit:v1';

export interface Saved {
  unlocked: number;
  sound: boolean;
  vibrate: boolean;
  palette: PaletteId;
}

const DEFAULTS: Saved = { unlocked: 1, sound: true, vibrate: true, palette: DEFAULT_PALETTE };

export function load(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      unlocked: Number.isInteger(raw.unlocked) && raw.unlocked > 0 ? raw.unlocked : DEFAULTS.unlocked,
      sound: typeof raw.sound === 'boolean' ? raw.sound : DEFAULTS.sound,
      vibrate: typeof raw.vibrate === 'boolean' ? raw.vibrate : DEFAULTS.vibrate,
      palette: isPalette(raw.palette) ? raw.palette : DEFAULTS.palette,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
