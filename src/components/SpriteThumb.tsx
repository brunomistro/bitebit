import { useEffect, useRef } from 'react';
import type { Sprite } from '../game/art';

/** Static pixel preview of a sprite. */
export function SpriteThumb({ sprite, size = 64, locked = false }: { sprite: Sprite; size?: number; locked?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = Math.max(...sprite.rows.map((r) => r.length));
    const h = sprite.rows.length;
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    sprite.rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === '.') return;
        ctx.fillStyle = locked ? 'rgba(255,255,255,0.18)' : sprite.palette[ch];
        ctx.fillRect(x, y, 1, 1);
      }),
    );
  }, [sprite, locked]);
  return <canvas ref={ref} className="thumb" style={{ width: size, height: size }} aria-hidden="true" />;
}
