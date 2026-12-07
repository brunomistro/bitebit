// Tiny wrapper around localStorage that never throws (private mode, blocked storage…).
const KEY = 'bitebit:v1';

export interface Saved {
  unlocked: number;
  sound: boolean;
}

const DEFAULTS: Saved = { unlocked: 1, sound: true };

export function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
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
