// A tiny buzz on phones. iOS Safari has no Vibration API, so there canVibrate is false and the switch stays hidden.
let enabled = true;

export const canVibrate =
  typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;

export function setVibrateEnabled(on: boolean) {
  enabled = on;
}

export function buzz(ms = 10) {
  if (enabled && canVibrate) navigator.vibrate(ms);
}
