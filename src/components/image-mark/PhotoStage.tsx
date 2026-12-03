import { motion } from 'framer-motion';
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { markBox, markSpots, spotAt, type PhotoMark, type Spot } from '../../lib/image/photo-mark';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from '../ui/accent';
import type { CanvasArt } from './markArt';
import { MarkedPhoto } from './MarkedPhoto';
import { usePhotoCanvas } from './usePhotoCanvas';

const EDGE = 1200;

/** One photo, big, with the mark on it. A single mark can be dragged anywhere. */
export function PhotoStage({
  file,
  mark,
  art,
  accent,
  onMove,
}: {
  file: File;
  mark: PhotoMark;
  art: CanvasArt | null;
  accent: Accent;
  onMove: (spot: Spot) => void;
}) {
  const still = useStillMotion();
  const { canvas, failed } = usePhotoCanvas(file, EDGE);
  const frame = useRef<HTMLDivElement>(null);
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  if (failed) {
    return (
      <div
        role="status"
        className="grid aspect-[4/3] place-items-center rounded-lg border border-dashed border-line-strong px-6 text-center text-muted"
      >
        {file.name} could not be opened, so it will be left out.
      </div>
    );
  }
  if (!canvas) return <div className="aspect-[4/3] animate-pulse rounded-lg bg-line" />;

  const w = canvas.width;
  const h = canvas.height;
  const aspect = art ? art.light.width / Math.max(1, art.light.height) : 1;
  const at = mark.layout === 'one' && art ? markSpots(mark, w, h, aspect)[0] : undefined;
  const box = at ? markBox(mark, w, h, aspect) : null;

  const pointer = (e: PointerEvent) => {
    const r = frame.current?.getBoundingClientRect();
    if (!r || !r.width) return null;
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
  };
  const moveTo = (x: number, y: number) => onMove(spotAt(mark, w, h, aspect, x, y));

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    const p = pointer(e);
    if (!p || !at || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    grab.current = { dx: p.x - at.x, dy: p.y - at.y };
    setDragging(true);
  };
  const move = (e: PointerEvent) => {
    const p = pointer(e);
    if (p && grab.current) moveTo(p.x - grab.current.dx, p.y - grab.current.dy);
  };
  const up = () => {
    grab.current = null;
    setDragging(false);
  };
  const keys = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.03;
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      e.key
    ];
    if (!by) return;
    e.preventDefault();
    const clamp = (n: number) => Math.min(1, Math.max(0, Math.round(n * 1000) / 1000));
    onMove({
      x: clamp(mark.spot.x + (by[0] ?? 0) * step),
      y: clamp(mark.spot.y + (by[1] ?? 0) * step),
    });
  };

  return (
    <div className="flex justify-center">
      <div
        ref={frame}
        data-testid="photo-stage"
        className="relative overflow-hidden rounded-lg shadow-[0_1px_2px_rgba(20,16,42,0.25),0_22px_44px_-20px_rgba(20,16,42,0.6)]"
        style={{ aspectRatio: `${w} / ${h}`, width: `min(100%, calc(var(--stage) * ${w / h}))` }}
      >
        <motion.div
          key={`${file.name}-${file.size}-${file.lastModified}`}
          className="size-full"
          initial={still ? false : { opacity: 0.2, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
        >
          <MarkedPhoto photo={canvas} mark={mark} art={art} className="block size-full" />
        </motion.div>

        {dragging
          ? (
              [
                ['x', mark.spot.x],
                ['y', mark.spot.y],
              ] as const
            )
              .filter(([, v]) => v === 0.5)
              .map(([axis]) => (
                <span
                  key={axis}
                  aria-hidden="true"
                  className={`pointer-events-none absolute ${axis === 'x' ? 'inset-y-0 left-1/2 w-px' : 'inset-x-0 top-1/2 h-px'}`}
                  style={{ background: `var(--${accent})` }}
                />
              ))
          : null}

        {at && box ? (
          <button
            type="button"
            aria-label="Move the watermark. Use the arrow keys."
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={keys}
            data-testid="mark-handle"
            className={`absolute touch-none rounded-sm border-2 border-dashed outline-none focus-visible:border-[var(--pick)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)] ${
              dragging
                ? 'cursor-grabbing border-[var(--pick)]'
                : 'cursor-grab border-transparent hover:border-[var(--pick)]'
            }`}
            style={
              {
                '--pick': `var(--${accent})`,
                left: `${((at.x - box.width / 2) / w) * 100}%`,
                top: `${((at.y - box.height / 2) / h) * 100}%`,
                width: `${(box.width / w) * 100}%`,
                height: `${(box.height / h) * 100}%`,
                rotate: `${-mark.looks.one.angle}deg`,
              } as CSSProperties
            }
          >
            {/* Easier to grab with a finger when the mark is small. */}
            <span className="absolute -inset-3" aria-hidden="true" />
          </button>
        ) : null}
        {art ? null : (
          <span className="absolute inset-x-0 bottom-[6%] mx-auto w-fit rounded-full bg-black/75 px-3 py-1 text-xs font-semibold text-white">
            {mark.kind === 'text'
              ? 'Type some words to see them here'
              : 'Add a logo to see it here'}
          </span>
        )}
      </div>
    </div>
  );
}
