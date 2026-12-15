import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  leanOf,
  paintFrame,
  paintGround,
  photoBox,
  type CollagePlan,
} from '../../lib/image/collage';
import { useI18n } from '../../i18n';
import type { Frame, Seam } from '../../lib/image/collage-layout';
import { CENTERED, clampView, cropBox, type CropView } from '../../lib/image/resize-names';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from '../ui/accent';
import type { CollagePhoto } from './usePhotos';

/** Canvas pixels along the board's long side. */
const LONG = 1280;

const makeCtx = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
};

interface Drag {
  id: string;
  index: number;
  x: number;
  y: number;
  view: CropView;
}

/**
 * The collage, live. Drag a photo inside its frame to move it, or onto another
 * frame to swap the two. Drag the gaps to give a photo more room. Photos glide
 * to their new frames whenever the layout changes.
 */
export function CollageBoard({
  plan,
  seams,
  photos,
  picked,
  accent,
  onPick,
  onView,
  onSwap,
  onSeam,
}: {
  plan: CollagePlan;
  seams: readonly Seam[];
  photos: readonly CollagePhoto[];
  picked: string | null;
  accent: Accent;
  onPick: (id: string) => void;
  onView: (id: string, view: CropView) => void;
  onSwap: (from: string, to: string) => void;
  onSeam: (seam: Seam, share: number) => void;
}) {
  const { t } = useI18n();
  const still = useStillMotion();
  const hintId = useId();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const glide = useRef(new Map<string, Frame>());
  const drag = useRef<Drag | null>(null);
  const seamDrag = useRef(false);
  const [over, setOver] = useState<number | null>(null);
  const [lift, setLift] = useState<{ index: number; dx: number; dy: number } | null>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const scale = LONG / Math.max(plan.width, plan.height);
    el.width = Math.round(plan.width * scale);
    el.height = Math.round(plan.height * scale);
    // The ground is costly to draw (blur), so it is kept for the whole glide.
    const ground = makeCtx(el.width, el.height);
    if (ground) {
      ground.scale(scale, scale);
      paintGround(ground, plan, photos[0]?.canvas ?? null, makeCtx);
    }
    const ids = new Set(photos.map((p) => p.id));
    for (const id of glide.current.keys()) if (!ids.has(id)) glide.current.delete(id);

    let raf = 0;
    const draw = (k: number) => {
      let moving = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (ground) ctx.drawImage(ground.canvas, 0, 0);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const one = (i: number) => {
        const p = photos[i];
        const to = plan.frames[i];
        if (!p || !to) return;
        const from = glide.current.get(p.id);
        let at = to;
        if (from && k < 1) {
          const mix = (a: number, b: number) => (Math.abs(b - a) < 0.5 ? b : a + (b - a) * k);
          at = {
            x: mix(from.x, to.x),
            y: mix(from.y, to.y),
            width: mix(from.width, to.width),
            height: mix(from.height, to.height),
          };
          if (at.x !== to.x || at.y !== to.y || at.width !== to.width || at.height !== to.height)
            moving = true;
        }
        glide.current.set(p.id, at);
        const lifted = lift?.index === i;
        if (lifted) {
          ctx.globalAlpha = 0.85;
          at = { ...at, x: at.x + lift.dx, y: at.y + lift.dy };
        }
        paintFrame(ctx, at, i, p.canvas, plan.views[i] ?? CENTERED, plan, scale);
        ctx.globalAlpha = 1;
      };
      photos.forEach((_, i) => {
        if (lift?.index !== i) one(i);
      });
      if (lift) one(lift.index);
      return moving;
    };
    if (still || seamDrag.current) draw(1);
    else {
      const step = () => {
        if (draw(0.22)) raf = requestAnimationFrame(step);
      };
      step();
    }
    return () => cancelAnimationFrame(raf);
  }, [plan, photos, lift, still]);

  const toBoard = (e: PointerEvent) => {
    const r = root.current?.getBoundingClientRect();
    if (!r?.width) return null;
    return {
      x: ((e.clientX - r.left) / r.width) * plan.width,
      y: ((e.clientY - r.top) / r.height) * plan.height,
    };
  };
  const frameAt = (p: { x: number; y: number }) =>
    plan.frames.findIndex(
      (f) => p.x >= f.x && p.x <= f.x + f.width && p.y >= f.y && p.y <= f.y + f.height,
    );

  /** A photo's view after moving it by so many board units. */
  const moved = (i: number, view: CropView, dx: number, dy: number): CropView | null => {
    const photo = photos[i]?.canvas;
    const frame = plan.frames[i];
    if (!photo || !frame) return null;
    const box = photoBox(frame, plan.style);
    const aspect = box.width / box.height;
    const c = cropBox(photo.width, photo.height, aspect, view);
    return clampView(photo.width, photo.height, aspect, {
      zoom: view.zoom,
      x: c.x + c.width / 2 - (dx / box.width) * c.width,
      y: c.y + c.height / 2 - (dy / box.height) * c.height,
    });
  };

  const down = (e: PointerEvent<HTMLButtonElement>, id: string, index: number) => {
    const p = toBoard(e);
    if (!p || e.button !== 0) return;
    // A finger first picks a photo, so the page can still be scrolled over the board.
    if (e.pointerType === 'touch' && picked !== id) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { id, index, ...p, view: plan.views[index] ?? CENTERED };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    const p = toBoard(e);
    if (!d || !p) return;
    const dx = p.x - d.x;
    const dy = p.y - d.y;
    const on = frameAt(p);
    if (on === d.index || (on < 0 && !lift)) {
      if (lift) {
        setLift(null);
        setOver(null);
      }
      const next = moved(d.index, d.view, dx, dy);
      if (next && Math.hypot(dx, dy) > 4) onView(d.id, next);
      return;
    }
    setLift({ index: d.index, dx, dy });
    setOver(on >= 0 ? on : null);
  };
  const end = (swap: boolean) => {
    const d = drag.current;
    drag.current = null;
    const target = over === null ? undefined : photos[over];
    if (swap && d && lift && target) {
      // The photo that was carried glides on from where it was dropped.
      const at = glide.current.get(d.id);
      if (at) glide.current.set(d.id, { ...at, x: at.x + lift.dx, y: at.y + lift.dy });
      onView(d.id, d.view);
      onSwap(d.id, target.id);
    }
    setLift(null);
    setOver(null);
  };

  const keys = (e: KeyboardEvent, id: string, index: number) => {
    const view = plan.views[index] ?? CENTERED;
    const step = e.shiftKey ? 60 : 15;
    const by = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[e.key];
    let next: CropView | null = null;
    if (by) next = moved(index, view, by[0] ?? 0, by[1] ?? 0);
    else if (e.key === '+' || e.key === '=') next = { ...view, zoom: view.zoom * 1.15 };
    else if (e.key === '-') next = { ...view, zoom: view.zoom / 1.15 };
    if (!next) return;
    e.preventDefault();
    const shown = photos[index]?.canvas;
    const f = plan.frames[index];
    if (!shown || !f) return;
    const box = photoBox(f, plan.style);
    onPick(id);
    onView(id, clampView(shown.width, shown.height, box.width / box.height, next));
  };

  const pos = (f: Frame): CSSProperties => ({
    left: `${(f.x / plan.width) * 100}%`,
    top: `${(f.y / plan.height) * 100}%`,
    width: `${(f.width / plan.width) * 100}%`,
    height: `${(f.height / plan.height) * 100}%`,
  });

  return (
    <div className="flex justify-center">
      <p id={hintId} className="sr-only">
        {t('collage.keysHint')}
      </p>
      <div
        ref={root}
        role="group"
        aria-label={t('collage.yours')}
        data-testid="collage-board"
        className="relative shadow-[0_1px_2px_rgba(20,16,42,0.25),0_22px_44px_-20px_rgba(20,16,42,0.6)]"
        style={
          {
            '--pick': `var(--${accent})`,
            aspectRatio: `${plan.width} / ${plan.height}`,
            width: `min(100%, calc(var(--stage) * ${plan.width / plan.height}))`,
          } as CSSProperties
        }
      >
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full rounded-sm" />
        {photos.map((p, i) => {
          const f = plan.frames[i];
          if (!f) return null;
          const on = picked === p.id;
          const target = over === i;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              aria-label={t('collage.frame', { n: i + 1, name: p.file.name })}
              aria-describedby={hintId}
              data-testid="collage-frame"
              onClick={() => onPick(p.id)}
              onPointerDown={(e) => down(e, p.id, i)}
              onPointerMove={move}
              onPointerUp={() => end(true)}
              onPointerCancel={() => end(false)}
              onKeyDown={(e) => keys(e, p.id, i)}
              className={`absolute cursor-grab transition-shadow outline-none active:cursor-grabbing ${
                on ? 'touch-none' : 'touch-manipulation'
              } ${
                target
                  ? 'bg-[color-mix(in_srgb,var(--pick)_35%,transparent)] shadow-[inset_0_0_0_4px_var(--pick)]'
                  : on
                    ? 'shadow-[inset_0_0_0_2px_#fff,0_0_0_3px_var(--pick)]'
                    : 'hover:shadow-[inset_0_0_0_2px_rgb(255_255_255/0.8)]'
              } focus-visible:shadow-[inset_0_0_0_2px_#fff,0_0_0_4px_var(--pick)]`}
              style={{
                ...pos(f),
                rotate: plan.style === 'prints' ? `${leanOf(i, f)}deg` : undefined,
              }}
            >
              {p.canvas ? null : (
                <span className="absolute inset-0 animate-pulse bg-line motion-reduce:animate-none" />
              )}
            </button>
          );
        })}
        {lift
          ? null
          : seams.map((s, n) => (
              <SeamHandle
                key={`${s.path}/${s.index}`}
                seam={s}
                number={n + 1}
                style={pos(s.frame)}
                toBoard={toBoard}
                live={(on) => {
                  seamDrag.current = on;
                }}
                onShare={(share) => onSeam(s, share)}
              />
            ))}
      </div>
    </div>
  );
}

function SeamHandle({
  seam,
  number,
  style,
  toBoard,
  live,
  onShare,
}: {
  seam: Seam;
  number: number;
  style: CSSProperties;
  toBoard: (e: PointerEvent) => { x: number; y: number } | null;
  live: (on: boolean) => void;
  onShare: (share: number) => void;
}) {
  const { t } = useI18n();
  const row = seam.dir === 'row';
  const grab = useRef<{ at: number; share: number } | null>(null);
  const along = (e: PointerEvent) => {
    const p = toBoard(e);
    return p ? (row ? p.x : p.y) : null;
  };
  const stop = () => {
    grab.current = null;
    live(false);
  };
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation={row ? 'vertical' : 'horizontal'}
      aria-label={t(row ? 'collage.gap.row' : 'collage.gap.col', { n: number })}
      aria-valuemin={15}
      aria-valuemax={85}
      aria-valuenow={Math.round(seam.share * 100)}
      data-testid="collage-seam"
      onPointerDown={(e) => {
        const at = along(e);
        if (at === null || e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        grab.current = { at, share: seam.share };
        live(true);
      }}
      onPointerMove={(e) => {
        const at = along(e);
        if (at === null || !grab.current) return;
        onShare(grab.current.share + (at - grab.current.at) / seam.span);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        const back = row ? 'ArrowLeft' : 'ArrowUp';
        const on = row ? 'ArrowRight' : 'ArrowDown';
        if (e.key !== back && e.key !== on) return;
        e.preventDefault();
        onShare(seam.share + (e.key === on ? 1 : -1) * (e.shiftKey ? 0.1 : 0.02));
      }}
      className="group absolute z-[1] outline-none"
      style={style}
    >
      {/* Easier to grab than the gap itself, which can be nothing at all. */}
      <span
        className={`absolute touch-none ${
          row
            ? 'inset-y-[14%] -right-2 -left-2 cursor-col-resize'
            : 'inset-x-[14%] -top-2 -bottom-2 cursor-row-resize'
        }`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/40 bg-white transition-[scale,background-color] group-hover:scale-125 group-hover:bg-[var(--pick)] group-focus-visible:scale-125 group-focus-visible:bg-[var(--pick)] group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-[var(--pick)] motion-reduce:group-hover:scale-100 ${
          row ? 'h-7 w-1.5' : 'h-1.5 w-7'
        }`}
      />
    </div>
  );
}
