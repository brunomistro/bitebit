import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EMPTY, type Board } from '../game/engine';

export const CELL = 24;

interface Props {
  board: Board;
  /** The untouched picture, drawn as a faint ghost where food has been eaten. */
  original: number[];
  palette: string[];
}

export interface BoardHandle {
  /** Screen-space center of a cell, for flying bite particles. */
  cellCenter(i: number): { x: number; y: number; size: number } | null;
}

/** Pixel board drawn on a canvas, with eaten cells shrinking away. */
export const BoardCanvas = forwardRef<BoardHandle, Props>(function BoardCanvas({ board, original, palette }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const eatenAt = useRef(new Map<number, number>());
  const wake = useRef<() => void>(() => {});
  const prev = useRef<number[] | null>(null);
  const latest = useRef({ board, original, palette });
  latest.current = { board, original, palette };

  useImperativeHandle(ref, () => ({
    cellCenter(i) {
      const c = canvasRef.current;
      if (!c) return null;
      const r = c.getBoundingClientRect();
      const s = r.width / board.w;
      const x = i % board.w;
      const y = Math.floor(i / board.w);
      return { x: r.left + (x + 0.5) * s, y: r.top + (y + 0.5) * s, size: s };
    },
  }));

  // Remember when each cell disappeared so it can shrink out.
  useEffect(() => {
    const now = performance.now();
    const before = prev.current;
    if (before && before.length === board.cells.length) {
      for (let i = 0; i < board.cells.length; i++) {
        if (before[i] !== EMPTY && board.cells[i] === EMPTY) eatenAt.current.set(i, now);
      }
    } else {
      eatenAt.current.clear();
    }
    // A restart refills cells mid-fade; drop those, or the draw loop never goes idle.
    for (const i of eatenAt.current.keys()) if (board.cells[i] !== EMPTY) eatenAt.current.delete(i);
    prev.current = board.cells.slice();
  }, [board]);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = canvasRef.current;
      const { board: b, original: orig, palette: pal } = latest.current;
      if (c) {
        const ctx = c.getContext('2d')!;
        if (c.width !== b.w * CELL || c.height !== b.h * CELL) {
          c.width = b.w * CELL;
          c.height = b.h * CELL;
        }
        ctx.clearRect(0, 0, c.width, c.height);
        const now = performance.now();
        const keys = new Set(b.keys);
        for (let i = 0; i < b.cells.length; i++) {
          const x = (i % b.w) * CELL;
          const y = Math.floor(i / b.w) * CELL;
          const v = b.cells[i];
          if (v === EMPTY) {
            if (orig[i] === EMPTY) continue;
            // ghost of the picture
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
            const t0 = eatenAt.current.get(i);
            if (t0 !== undefined) {
              const p = (now - t0) / 220;
              if (p >= 1) eatenAt.current.delete(i);
              else drawBead(ctx, x, y, pal[orig[i]], 1 - p);
            }
            continue;
          }
          drawBead(ctx, x, y, pal[v], 1);
          if (keys.has(i)) drawKey(ctx, x, y);
        }
      }
      // Keep drawing only while an eaten pixel is still fading out; otherwise sleep until the board changes.
      raf = eatenAt.current.size ? requestAnimationFrame(draw) : 0;
    };
    wake.current = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    wake.current();
    return () => {
      cancelAnimationFrame(raf);
      wake.current = () => {};
    };
  }, []);

  useEffect(() => wake.current(), [board, original, palette]);

  return (
    <canvas
      ref={canvasRef}
      className="board"
      width={board.w * CELL}
      height={board.h * CELL}
      role="img"
      aria-label="Pixel food picture"
    />
  );
});

function drawBead(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, scale: number) {
  const pad = 1 + (1 - scale) * (CELL / 2 - 1);
  const s = CELL - pad * 2;
  if (s <= 0) return;
  ctx.globalAlpha = scale < 1 ? Math.max(0, scale) : 1;
  ctx.fillStyle = color;
  ctx.fillRect(x + pad, y + pad, s, s);
  // soft highlight + shadow for a chunky "bead" look
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(x + pad, y + pad, s, Math.max(1, s * 0.18));
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x + pad, y + pad + s * 0.82, s, s * 0.18);
  ctx.globalAlpha = 1;
}

/** A gold key on a pixel that opens a lock once eaten. Outlined, so it reads on any food color. */
function drawKey(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.beginPath();
  ctx.arc(x + 8, y + 11.5, 4, 0, Math.PI * 2); // bow
  ctx.moveTo(x + 12, y + 11.5);
  ctx.lineTo(x + 20, y + 11.5); // shaft
  ctx.moveTo(x + 16, y + 11.5);
  ctx.lineTo(x + 16, y + 15.5); // teeth
  ctx.moveTo(x + 20, y + 11.5);
  ctx.lineTo(x + 20, y + 16.5);
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#2b1d3a'; // the badges' dark ink
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffd24a';
  ctx.stroke();
}
