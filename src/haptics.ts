// A tiny buzz on phones. iOS Safari has no Vibration API, so there canVibrate is false and the switch stays hidden.
let enabled = true;
let last = -Infinity;

// 25 ms: shorter pulses don't spin up most phone motors enough to feel.
export const BUZZ_MS = 25;
// Bites land every 70 ms; one buzz per 300 ms keeps eating a light tick-tick, not a rattle.
const GAP_MS = 300;

export const canVibrate =
  typeof navigator !== 'undefined' &&
  'vibrate' in navigator &&
  typeof matchMedia === 'function' &&
  matchMedia('(pointer: coarse)').matches;

export function setVibrateEnabled(on: boolean) {
  enabled = on;
}

export function buzz() {
  if (!enabled || !canVibrate) return;
  const now = performance.now();
  if (now - last < GAP_MS) return;
  last = now;
  navigator.vibrate(BUZZ_MS);
}
