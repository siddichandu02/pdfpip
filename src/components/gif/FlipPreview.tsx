import { motion } from 'framer-motion';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  frameDelays,
  frameOrder,
  paintFrame,
  playTime,
  secondsText,
  type GifLook,
} from '../../lib/image/gif';
import { useI18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import type { CollagePhoto } from '../collage/usePhotos';

/** Long side of the live preview, in canvas pixels. */
const PREVIEW_EDGE = 480;

const PlayIcon = () => (
  <svg viewBox="0 0 16 16" className="size-full" fill="currentColor">
    <path d="M4.5 2.8v10.4a.6.6 0 0 0 .9.5l8-5.2a.6.6 0 0 0 0-1L5.4 2.3a.6.6 0 0 0-.9.5Z" />
  </svg>
);
const PauseIcon = () => (
  <svg viewBox="0 0 16 16" className="size-full" fill="currentColor">
    <rect x="3.5" y="2.5" width="3.2" height="11" rx="1" />
    <rect x="9.3" y="2.5" width="3.2" height="11" rx="1" />
  </svg>
);

/**
 * The GIF as it will play, drawn live from the small copies: same order, same
 * speed, bounce and pause on the last frame. Under it, a film strip of every
 * photo with the one showing lifted; clicking a frame stops there. With
 * reduced motion it starts paused.
 */
export function FlipPreview({
  photos,
  look,
  size,
  accent,
}: {
  photos: readonly CollagePhoto[];
  look: GifLook;
  /** Shape of the GIF; the preview is drawn smaller at the same shape. */
  size: { width: number; height: number };
  accent: Accent;
}) {
  const { t, locale } = useI18n();
  const still = useStillMotion();
  const [playing, setPlaying] = useState(!still);
  const [step, setStep] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strip = useRef<HTMLOListElement>(null);

  const order = frameOrder(photos.length, look.bounce);
  const delays = frameDelays(order, look.delay, look.holdLast);
  const at = order.length ? step % order.length : 0;
  const showing = order[at] ?? 0;
  const photo = photos[showing];
  const scale = Math.min(1, PREVIEW_EDGE / Math.max(size.width, size.height));
  const w = Math.round(size.width * scale);
  const h = Math.round(size.height * scale);

  // Next frame after this one's delay.
  const wait = delays[at] ?? look.delay;
  useEffect(() => {
    if (!playing || order.length < 2) return;
    const t = window.setTimeout(() => setStep((s) => (s + 1) % order.length), wait);
    return () => window.clearTimeout(t);
  }, [playing, step, wait, order.length]);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    if (photo?.canvas) paintFrame(ctx, photo.canvas, w, h, look);
    else {
      ctx.fillStyle = look.ground;
      ctx.fillRect(0, 0, w, h);
    }
  }, [photo, w, h, look]);

  // Keep the lifted frame in view on the strip without moving the page.
  useEffect(() => {
    const list = strip.current;
    const item = list?.children[showing] as HTMLElement | undefined;
    if (!list || !item) return;
    const left = item.offsetLeft - list.clientWidth / 2 + item.clientWidth / 2;
    list.scrollTo?.({ left, behavior: still || playing ? 'auto' : 'smooth' });
  }, [showing, still, playing]);

  const jump = (i: number) => {
    setPlaying(false);
    setStep(Math.max(0, order.indexOf(i)));
  };

  return (
    <div style={{ '--pick': `var(--${accent})` } as CSSProperties}>
      <div className="grid place-items-center rounded-2xl bg-canvas/50 p-3 ring-1 ring-line sm:p-4">
        <canvas
          ref={canvas}
          width={w}
          height={h}
          role="img"
          aria-label={t('gif.preview', {
            n: at + 1,
            total: order.length,
            name: photo?.file.name ?? '',
          })}
          data-testid="gif-preview"
          data-frame={at}
          className="block h-auto max-h-[var(--stage,24rem)] w-auto max-w-full rounded-lg shadow-soft"
        />
      </div>

      <div className="mt-3 flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          icon={playing ? <PauseIcon /> : <PlayIcon />}
          onClick={() => setPlaying((p) => !p)}
          disabled={order.length < 2}
          aria-pressed={playing}
        >
          {playing ? t('gif.pause') : t('gif.play')}
        </Button>
        <p className="min-w-0 text-sm text-muted tabular-nums">
          {t('gif.frameOf', { n: at + 1, total: order.length })}
          <span className="max-sm:hidden">
            {t('gif.passTakes', { pass: secondsText(playTime(delays), locale) })}
          </span>
        </p>
      </div>

      <ol
        ref={strip}
        aria-label={t('gif.strip')}
        className="film-strip relative mt-3 flex snap-x gap-1.5 overflow-x-auto rounded-xl px-2 py-3.5"
      >
        {photos.map((p, i) => {
          const on = i === showing;
          return (
            <li key={p.id} className="relative shrink-0 snap-center">
              <button
                type="button"
                onClick={() => jump(i)}
                aria-current={on ? 'true' : undefined}
                aria-label={t('gif.show', { n: i + 1, name: p.file.name })}
                className="relative block cursor-pointer rounded-[5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)]"
              >
                <motion.span
                  className="relative block"
                  initial={false}
                  animate={{ y: on && !still ? -3 : 0, scale: on && !still ? 1.06 : 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                >
                  <Thumb photo={p} />
                  <span
                    aria-hidden="true"
                    className={`absolute -inset-[3px] rounded-[7px] border-2 border-[var(--pick)] ${
                      on ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </motion.span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** One photo on the strip, drawn once from its small copy. */
function Thumb({ photo }: { photo: CollagePhoto }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const src = photo.canvas;
  const height = 44;
  const width = src ? Math.round(Math.min(2, Math.max(0.5, src.width / src.height)) * height) : 33;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || !src) return;
    paintFrame(ctx, src, width * 2, height * 2, { fit: 'fill', ground: '#16142b' });
  }, [src, width]);
  return src ? (
    <canvas
      ref={ref}
      width={width * 2}
      height={height * 2}
      className="block rounded-[4px]"
      style={{ width, height }}
    />
  ) : (
    <span className="block animate-pulse rounded-[4px] bg-white/15" style={{ width, height }} />
  );
}
