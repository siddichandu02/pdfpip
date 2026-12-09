// Collage drawing: board size and file name, where each photo sits in its
// frame (flat, or as tilted prints with a white border), and painting the
// ground and frames. The layout itself comes from collage-layout.ts; this
// file only draws, so the preview and the saved board share it.

import type { Frame } from './collage-layout';
import { cropBox, type CropView } from './resize-names';

/** Photos edge to edge (flat), or as tilted prints with a white border. */
export type CollageStyle = 'flat' | 'prints';
/** "photo" spreads a blurred copy of the first photo behind the others. */
export type CollageGround = 'photo' | (string & {});
/** The file type the collage is saved as. */
export type CollageType = 'image/jpeg' | 'image/png';

/** Everything needed to draw a collage, in board units. */
export interface CollagePlan {
  width: number;
  height: number;
  frames: Frame[];
  views: CropView[];
  /** Corner radius in board units. */
  radius: number;
  style: CollageStyle;
  ground: CollageGround;
}

export const COLLAGE_QUALITY = 0.93;

export const SHAPES = [
  { id: 'square', label: 'Square', note: '1:1', aspect: 1 },
  { id: 'portrait', label: 'Portrait', note: '4:5', aspect: 4 / 5 },
  { id: 'story', label: 'Story', note: '9:16', aspect: 9 / 16 },
  { id: 'photo', label: 'Photo', note: '3:2', aspect: 3 / 2 },
  { id: 'wide', label: 'Wide', note: '16:9', aspect: 16 / 9 },
] as const;
/** The board's shape, one of SHAPES. */
export type ShapeId = (typeof SHAPES)[number]['id'];

/** Long side in pixels. */
export const SIZES = { screen: 1920, large: 3000, print: 4800 } as const;
/** How big the saved board is, one of SIZES. */
export type SizeId = keyof typeof SIZES;

export function collagePixels(aspect: number, long: number) {
  return aspect >= 1
    ? { width: long, height: Math.round(long / aspect) }
    : { width: Math.round(long * aspect), height: long };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** A name with the day in it, since a collage has no one file to be named after. */
export const collageName = (type: string, day: Date) =>
  `collage-${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}.${type === 'image/png' ? 'png' : 'jpg'}`;

const LEANS = [-2.2, 1.6, -1.1, 2.4, -1.7, 1, 2];
/**
 * How far a print leans, in degrees. Never the same for two neighbours, and
 * less for a big one, whose corners would otherwise swing off the board.
 */
export const leanOf = (i: number, frame: Frame) =>
  (LEANS[i % LEANS.length] ?? 0) * Math.min(1, 460 / Math.max(frame.width, frame.height));

/** The photo's part of a frame: all of it, or the inside of a print's white border. */
export function photoBox(frame: Frame, style: CollageStyle): Frame {
  if (style === 'flat') return frame;
  const edge = Math.min(frame.width, frame.height) * 0.05;
  return {
    x: frame.x + edge,
    y: frame.y + edge,
    width: frame.width - edge * 2,
    height: frame.height - edge * 3.4,
  };
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** Anything the canvas can draw that knows its own size: an image, a bitmap or a canvas. */
export type Picture = CanvasImageSource & { width: number; height: number };
/** Makes a scratch drawing surface of the given size, or null where the browser cannot. */
export type MakeCtx = (width: number, height: number) => Ctx | null;

/** The colour (or the blurred photo) behind everything. Works in board units. */
export function paintGround(
  ctx: Ctx,
  plan: Pick<CollagePlan, 'width' | 'height' | 'ground'>,
  first: Picture | null,
  makeCtx: MakeCtx,
) {
  const { width, height } = plan;
  ctx.fillStyle = plan.ground === 'photo' ? '#2a2740' : plan.ground;
  ctx.fillRect(0, 0, width, height);
  if (plan.ground !== 'photo' || !first) return;
  // Drawn tiny and then stretched in steps: a blur that works in every browser.
  let from: Picture = first;
  let crop = cropBox(first.width, first.height, width / height, { x: 0.5, y: 0.5, zoom: 1 });
  for (const edge of [96, 24, 8, 24, 96, 384]) {
    const w = Math.max(2, Math.round(edge * Math.min(1, width / height)));
    const h = Math.max(2, Math.round(edge * Math.min(1, height / width)));
    const small = makeCtx(w, h);
    if (!small) return;
    small.imageSmoothingEnabled = true;
    small.imageSmoothingQuality = 'high';
    small.drawImage(
      from,
      crop.x * from.width,
      crop.y * from.height,
      crop.width * from.width,
      crop.height * from.height,
      0,
      0,
      w,
      h,
    );
    from = small.canvas as Picture;
    crop = { x: 0, y: 0, width: 1, height: 1 };
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(from, 0, 0, width, height);
  ctx.fillStyle = 'rgb(16 14 34 / 0.28)';
  ctx.fillRect(0, 0, width, height);
}

function roundedPath(ctx: Ctx, b: Frame, radius: number) {
  const r = Math.max(0, Math.min(radius, b.width / 2, b.height / 2));
  ctx.beginPath();
  ctx.moveTo(b.x + r, b.y);
  ctx.arcTo(b.x + b.width, b.y, b.x + b.width, b.y + b.height, r);
  ctx.arcTo(b.x + b.width, b.y + b.height, b.x, b.y + b.height, r);
  ctx.arcTo(b.x, b.y + b.height, b.x, b.y, r);
  ctx.arcTo(b.x, b.y, b.x + b.width, b.y, r);
  ctx.closePath();
}

/** One photo in its frame. `scale` is canvas pixels per board unit (shadows need it). */
export function paintFrame(
  ctx: Ctx,
  frame: Frame,
  index: number,
  photo: Picture | null,
  view: CropView,
  plan: Pick<CollagePlan, 'radius' | 'style'>,
  scale: number,
) {
  if (frame.width <= 0 || frame.height <= 0) return;
  ctx.save();
  const print = plan.style === 'prints';
  const radius = print ? Math.min(plan.radius, 14) : plan.radius;
  if (print) {
    const cx = frame.x + frame.width / 2;
    const cy = frame.y + frame.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate((leanOf(index, frame) * Math.PI) / 180);
    ctx.translate(-cx, -cy);
    ctx.save();
    ctx.shadowColor = 'rgb(16 14 34 / 0.38)';
    ctx.shadowBlur = 26 * scale;
    ctx.shadowOffsetY = 9 * scale;
    ctx.fillStyle = '#fffdf8';
    roundedPath(ctx, frame, radius);
    ctx.fill();
    ctx.restore();
  }
  const box = photoBox(frame, plan.style);
  roundedPath(ctx, box, print ? radius / 2 : radius);
  ctx.clip();
  if (photo) {
    const c = cropBox(photo.width, photo.height, box.width / box.height, view);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      photo,
      c.x * photo.width,
      c.y * photo.height,
      c.width * photo.width,
      c.height * photo.height,
      box.x,
      box.y,
      box.width,
      box.height,
    );
  } else {
    ctx.fillStyle = 'rgb(140 134 175 / 0.35)';
    ctx.fillRect(box.x, box.y, box.width, box.height);
  }
  ctx.restore();
}
