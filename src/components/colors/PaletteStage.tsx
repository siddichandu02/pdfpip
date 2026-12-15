import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { inkOn, toHex, type Rgb, type Spot, type Swatch } from '../../lib/image/palette';
import { useI18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import { pixelAt, type PalettePhoto } from './usePalettePhotos';

interface Loupe {
  x: number;
  y: number;
  rgb: Rgb;
}

/**
 * The photo, with a ring on each colour where it can be seen. Clicking the
 * photo picks the colour under the pointer; a little loupe shows it first.
 */
export function PaletteStage({
  photos,
  current,
  onCurrent,
  swatches,
  active,
  onActive,
  onPick,
  canPick,
}: {
  photos: readonly PalettePhoto[];
  current: number;
  onCurrent: (i: number) => void;
  swatches: readonly Swatch[];
  active: number | null;
  onActive: (i: number | null) => void;
  onPick: (rgb: Rgb, spot: Spot) => void;
  canPick: boolean;
}) {
  const { t } = useI18n();
  const still = useStillMotion();
  const photo = photos[current] ?? photos[0];
  const ref = useRef<HTMLCanvasElement>(null);
  const [loupe, setLoupe] = useState<Loupe | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !photo) return;
    canvas.width = photo.canvas.width;
    canvas.height = photo.canvas.height;
    ctx.drawImage(photo.canvas, 0, 0);
  }, [photo]);

  if (!photo) return null;
  const at = (e: MouseEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height));
    const rgb = pixelAt(photo.canvas, x, y);
    return rgb ? { x, y, rgb } : null;
  };
  const index = photos.indexOf(photo);

  return (
    <div>
      <div className="grid place-items-center rounded-2xl border border-line bg-canvas/60 p-3 sm:p-4">
        <div
          className={`relative max-w-full touch-manipulation ${canPick ? 'cursor-crosshair' : ''}`}
          data-testid="palette-stage"
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse') setLoupe(at(e));
          }}
          onPointerLeave={() => setLoupe(null)}
          onClick={(e) => {
            if (!canPick) return;
            const hit = at(e);
            if (hit) onPick(hit.rgb, { photo: index, x: hit.x, y: hit.y });
          }}
        >
          <canvas
            ref={ref}
            role="img"
            aria-label={t('colors.photoHint', { name: photo.file.name })}
            className="block h-auto max-h-[var(--stage)] w-auto max-w-full rounded-lg"
            style={{ aspectRatio: `${photo.canvas.width} / ${photo.canvas.height}` }}
          />
          {swatches.map((s, i) =>
            s.spot && s.spot.photo === index ? (
              <motion.span
                key={`${s.hex}-${i}`}
                aria-hidden="true"
                data-part="spot"
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_2px_10px_rgb(0_0_0/0.35)]"
                style={{ left: `${s.spot.x * 100}%`, top: `${s.spot.y * 100}%`, background: s.hex }}
                initial={still ? false : { scale: 0 }}
                animate={{
                  width: active === i ? 30 : 18,
                  height: active === i ? 30 : 18,
                  scale: 1,
                  zIndex: active === i ? 2 : 1,
                }}
                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                onPointerEnter={() => onActive(i)}
                onPointerLeave={() => onActive(null)}
              />
            ) : null,
          )}
          <AnimatePresence>
            {loupe && canPick ? (
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute z-10 grid h-14 w-14 place-items-end justify-center rounded-full border-4 border-white pb-1.5 text-[10px] font-bold shadow-[0_6px_18px_rgb(0_0_0/0.35)]"
                style={{
                  left: `calc(${loupe.x * 100}% + 18px)`,
                  top: `calc(${loupe.y * 100}% - 72px)`,
                  background: toHex(loupe.rgb),
                  color: inkOn(loupe.rgb),
                }}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.12 }}
              >
                {toHex(loupe.rgb).toUpperCase()}
              </motion.span>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
      {photos.length > 1 ? (
        <div
          className="mt-3 flex gap-2 overflow-x-auto pb-1"
          role="group"
          aria-label={t('colors.photos')}
        >
          {photos.map((p, i) => (
            <Thumb key={p.id} photo={p} on={p === photo} onClick={() => onCurrent(i)} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Thumb({ photo, on, onClick }: { photo: PalettePhoto; on: boolean; onClick: () => void }) {
  const { t } = useI18n();
  const url = useMemo(() => {
    const c = document.createElement('canvas');
    const k = 96 / Math.max(photo.canvas.width, photo.canvas.height);
    c.width = Math.max(1, Math.round(photo.canvas.width * k));
    c.height = Math.max(1, Math.round(photo.canvas.height * k));
    c.getContext('2d')?.drawImage(photo.canvas, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  }, [photo]);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={t('colors.show', { name: photo.file.name })}
      className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)] ${
        on ? 'scale-105 border-[var(--coral)]' : 'border-transparent opacity-70 hover:opacity-100'
      }`}
    >
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : null}
    </button>
  );
}
