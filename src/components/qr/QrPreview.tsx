import { useEffect, useRef } from 'react';
import { QUIET } from '../../lib/qr/code';
import { eyesPath, logoHole, moduleTest } from '../../lib/qr/picture';
import { useStillMotion } from '../../useStillMotion';
import { paintQr, type QrDesign } from './drawQr';

const SIDE = 720;
const MOVE_MS = 260;
/** Modules at the rim start this much later than the ones in the middle. */
const WAVE_MS = 200;

const ease = (t: number) => 1 - (1 - t) ** 3;

/**
 * The live code. When the words change, only the modules that differ grow or
 * shrink, in a wave from the middle outwards. The settled picture is drawn by
 * the same code that draws the saved file.
 */
export function QrPreview({ design, label }: { design: QrDesign; label?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useStillMotion();
  /** How grown each module is right now, kept so fast typing never jumps. */
  const grown = useRef<{ size: number; by: Float32Array } | null>(null);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const { grid, look, logo } = design;
    const { size } = grid;
    const on = moduleTest(grid, logo ? logoHole(size) : undefined);
    const target = Float32Array.from({ length: size * size }, (_, i) =>
      on(Math.floor(i / size), i % size) ? 1 : 0,
    );
    const from =
      grown.current?.size === size ? grown.current.by.slice() : new Float32Array(size * size);
    const changed = target.some((v, i) => v !== from[i]);
    if (still || !changed) {
      grown.current = { size, by: target };
      paintQr(ctx, SIDE, design);
      return;
    }

    const px = Math.floor(SIDE / (size + QUIET * 2));
    const offset = Math.floor((SIDE - px * size) / 2);
    const eyes = new Path2D(eyesPath(size, look.shape));
    const by = from.slice();
    grown.current = { size, by };
    const mid = (size - 1) / 2;
    const t0 = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const t = now - t0;
      if (t >= MOVE_MS + WAVE_MS) {
        grown.current = { size, by: target };
        paintQr(ctx, SIDE, design);
        return;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = look.paper;
      ctx.fillRect(0, 0, SIDE, SIDE);
      ctx.setTransform(px, 0, 0, px, offset, offset);
      ctx.fillStyle = look.ink;
      ctx.fill(eyes);
      for (let i = 0; i < by.length; i++) {
        const r = Math.floor(i / size);
        const c = i % size;
        const wait = (Math.hypot(r - mid, c - mid) / (mid * Math.SQRT2)) * WAVE_MS;
        const k = ease(Math.min(1, Math.max(0, (t - wait) / MOVE_MS)));
        const a = from[i] ?? 0;
        const v = a + ((target[i] ?? 0) - a) * k;
        by[i] = v;
        if (v < 0.02) continue;
        if (look.shape === 'dots') {
          ctx.beginPath();
          ctx.arc(c + 0.5, r + 0.5, 0.44 * v, 0, Math.PI * 2);
          ctx.fill();
        } else ctx.fillRect(c + (1 - v) / 2, r + (1 - v) / 2, v, v);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [design, still]);

  return (
    <canvas
      ref={canvas}
      width={SIDE}
      height={SIDE}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-testid={label ? 'qr-preview' : undefined}
      className="block aspect-square w-full"
    />
  );
}
