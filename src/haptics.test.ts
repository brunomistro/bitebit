import { afterEach, describe, expect, it, vi } from 'vitest';

// canVibrate is read at import, so stub a touch phone first, then import fresh.
async function phone() {
  const vibrate = vi.fn(() => true);
  vi.stubGlobal('navigator', { vibrate });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.resetModules();
  const mod = await import('./haptics');
  return { ...mod, vibrate };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('buzz', () => {
  it('buzzes at most once per 300 ms', async () => {
    const { buzz, vibrate, BUZZ_MS } = await phone();
    const now = vi.spyOn(performance, 'now');
    for (const t of [1000, 1070, 1140, 1299, 1300, 1370]) {
      now.mockReturnValue(t);
      buzz();
    }
    expect(vibrate.mock.calls).toEqual([[BUZZ_MS], [BUZZ_MS]]);
  });

  it('stays quiet when switched off', async () => {
    const { buzz, setVibrateEnabled, vibrate } = await phone();
    setVibrateEnabled(false);
    buzz();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('is unavailable without matchMedia', async () => {
    vi.stubGlobal('navigator', { vibrate: () => true });
    vi.stubGlobal('matchMedia', undefined);
    vi.resetModules();
    const { canVibrate } = await import('./haptics');
    expect(canVibrate).toBe(false);
  });
});
