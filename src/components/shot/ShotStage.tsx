import { motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n';
import { layoutShot, paintShot, type ShotLook } from '../../lib/image/beautify';
import { useStillMotion } from '../../useStillMotion';
import { describeLook } from './shotLook';
import type { OpenedShot } from './useShot';

/** Long side of the preview canvas, in its own pixels. */
const PREVIEW = 1400;

const makeCtx = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
};

/** The live preview, drawn with the same code the worker saves with. */
export function ShotStage({ shot, look }: { shot: OpenedShot; look: ShotLook }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useStillMotion();
  const i18n = useI18n();
  const layout = layoutShot(shot.width, shot.height, look);
  const k = PREVIEW / Math.max(layout.width, layout.height);
  const width = Math.max(1, Math.round(layout.width * k));
  const height = Math.max(1, Math.round(layout.height * k));

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const l = layoutShot(shot.width, shot.height, look);
    const s = canvas.width / l.width;
    ctx.scale(s, canvas.height / l.height);
    paintShot(ctx, l, look, shot.canvas, makeCtx, s);
  }, [shot, look, width, height]);

  return (
    <div
      className="shot-checker grid max-h-[var(--stage)] place-items-center overflow-hidden rounded-2xl border border-line p-3 sm:p-5"
      data-testid="shot-stage"
      data-frame={look.frame}
      data-ground={look.ground.kind}
    >
      <motion.canvas
        key={look.frame}
        ref={ref}
        width={width}
        height={height}
        role="img"
        aria-label={describeLook(look, i18n)}
        initial={still ? false : { scale: 0.97, opacity: 0.6 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 26 }}
        className="block h-auto max-h-[calc(var(--stage)-2.5rem)] w-auto max-w-full rounded-[3px]"
        style={{ aspectRatio: `${width} / ${height}` }}
      />
    </div>
  );
}
