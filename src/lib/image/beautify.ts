// Screenshot beautifier maths and drawing: the gradient grounds, the frames
// (browser window, dark browser, phone), where the shot sits on the board and
// how it is painted. Shared by the live preview and the saved picture, so
// both always match. Grounds reuse the collage painter.

import { paintGround, type MakeCtx, type Picture } from './collage';

/** The frame drawn round the screenshot: none, a light or dark browser window, or a phone. */
export type FrameKind = 'none' | 'browser' | 'browser-dark' | 'phone';

export const MESHES = {
  dusk: {
    label: 'Dusk',
    base: '#2a1f5c',
    blobs: [
      ['#7C5CFF', 0.12, 0.18],
      ['#FF6B8B', 0.88, 0.86],
      ['#FFC857', 0.92, 0.08],
    ],
  },
  lagoon: {
    label: 'Lagoon',
    base: '#0f3b4f',
    blobs: [
      ['#4CC9F0', 0.18, 0.14],
      ['#3DDC97', 0.82, 0.9],
      ['#7C5CFF', 0.96, 0.18],
    ],
  },
  peach: {
    label: 'Peach',
    base: '#ffd9c2',
    blobs: [
      ['#FF6B8B', 0.08, 0.92],
      ['#FFC857', 0.86, 0.12],
      ['#ff9db1', 0.55, 0.5],
    ],
  },
  lilac: {
    label: 'Lilac',
    base: '#efeaff',
    blobs: [
      ['#c9b8ff', 0.18, 0.2],
      ['#ffd1dc', 0.86, 0.78],
      ['#bfe9ff', 0.82, 0.08],
    ],
  },
  mint: {
    label: 'Mint',
    base: '#e3fbef',
    blobs: [
      ['#3DDC97', 0.12, 0.85],
      ['#4CC9F0', 0.9, 0.2],
      ['#FFC857', 0.7, 0.95],
    ],
  },
  night: {
    label: 'Night',
    base: '#0B0B1A',
    blobs: [
      ['#7C5CFF', 0.18, 0.86],
      ['#4CC9F0', 0.88, 0.12],
    ],
  },
} as const satisfies Record<
  string,
  { label: string; base: string; blobs: readonly (readonly [string, number, number])[] }
>;
/** One of the gradient mesh grounds above. */
export type MeshId = keyof typeof MESHES;

/** What sits behind the screenshot: a gradient mesh, a flat colour, a blurred copy of the shot, or nothing. */
export type ShotGround =
  | { kind: 'mesh'; id: MeshId }
  | { kind: 'solid'; color: string }
  | { kind: 'blur' }
  | { kind: 'clear' };

export const SHOT_SHAPES = [
  { id: 'auto', label: 'Fit', note: 'snug', aspect: 0 },
  { id: 'square', label: 'Square', note: '1:1', aspect: 1 },
  { id: 'portrait', label: 'Portrait', note: '4:5', aspect: 4 / 5 },
  { id: 'wide', label: 'Wide', note: '16:9', aspect: 16 / 9 },
] as const;
/** The board's shape: snug round the shot, or a fixed aspect from SHOT_SHAPES. */
export type ShotShapeId = (typeof SHOT_SHAPES)[number]['id'];

/** Every choice on the Beautify screenshot page, as the preview and the saved picture both read it. */
export interface ShotLook {
  ground: ShotGround;
  /** Room around the screenshot, as a share of its framed long side (0 to 0.3). */
  padding: number;
  /** Corner rounding, as a share of the framed short side (0 to 0.08). */
  radius: number;
  /** Shadow strength, 0 (none) to 1. */
  shadow: number;
  frame: FrameKind;
  /** Text in the browser frame's address bar. */
  address: string;
  shape: ShotShapeId;
}

/** A rectangle in the screenshot's own pixels. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where everything goes, in the screenshot's own pixels. */
export interface ShotLayout {
  width: number;
  height: number;
  /** The screenshot plus its frame. */
  card: Box;
  /** The screenshot itself. */
  shot: Box;
  cardRadius: number;
  shotRadius: number;
  /** Height of the browser bar, 0 without one. */
  bar: number;
  /** Width of the phone's bezel, 0 without one. */
  bezel: number;
}

export const MAX_PADDING = 0.3;
export const MAX_RADIUS = 0.08;

const clamp = (v: number, lo: number, hi: number) =>
  Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;

/** Lay out a `w` x `h` screenshot in its frame, padding and canvas shape. */
export function layoutShot(w: number, h: number, look: ShotLook): ShotLayout {
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  const short = Math.min(w, h);
  const bar =
    look.frame === 'browser' || look.frame === 'browser-dark'
      ? Math.max(18, Math.round(w * 0.042))
      : 0;
  const bezel = look.frame === 'phone' ? Math.max(6, Math.round(short * 0.04)) : 0;
  const cardW = w + bezel * 2;
  const cardH = h + bar + bezel * 2;
  const asked = clamp(look.radius, 0, MAX_RADIUS) * Math.min(cardW, cardH);
  // A phone's screen is always rounded; its body follows the screen's curve.
  const shotRadius = bezel ? Math.max(asked, short * 0.07) : asked;
  const cardRadius = bezel ? shotRadius + bezel : asked;

  const pad = Math.round(clamp(look.padding, 0, MAX_PADDING) * Math.max(cardW, cardH));
  let width = cardW + pad * 2;
  let height = cardH + pad * 2;
  const aspect = SHOT_SHAPES.find((s) => s.id === look.shape)?.aspect ?? 0;
  if (aspect > 0) {
    if (width / height < aspect) width = Math.round(height * aspect);
    else height = Math.round(width / aspect);
  }
  const card = {
    x: Math.round((width - cardW) / 2),
    y: Math.round((height - cardH) / 2),
    width: cardW,
    height: cardH,
  };
  const shot = { x: card.x + bezel, y: card.y + bezel + bar, width: w, height: h };
  return { width, height, card, shot, cardRadius, shotRadius, bar, bezel };
}

/** Output size for a layout at `scale` (1 or 2). */
export const shotPixels = (layout: Pick<ShotLayout, 'width' | 'height'>, scale: number) => ({
  width: Math.round(layout.width * scale),
  height: Math.round(layout.height * scale),
});

/** "My shot.PNG" becomes "My shot-framed.png". */
export function framedName(name: string, type: string) {
  const stem = name.replace(/\.[^.]+$/, '') || 'screenshot';
  return `${stem}-framed.${type === 'image/jpeg' ? 'jpg' : 'png'}`;
}

/** True when the background is dark enough to want light text and lines around it. */
export function groundIsDark(ground: ShotGround) {
  if (ground.kind === 'clear') return false;
  const hex =
    ground.kind === 'mesh'
      ? MESHES[ground.id].base
      : ground.kind === 'solid'
        ? ground.color
        : '#2a2740';
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  if (!Number.isFinite(n)) return false;
  const lum = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return lum < 128;
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const fade = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${alpha})`;
};

export function roundRect(ctx: Ctx, b: Box, radius: number) {
  const r = Math.max(0, Math.min(radius, b.width / 2, b.height / 2));
  ctx.beginPath();
  ctx.moveTo(b.x + r, b.y);
  ctx.arcTo(b.x + b.width, b.y, b.x + b.width, b.y + b.height, r);
  ctx.arcTo(b.x + b.width, b.y + b.height, b.x, b.y + b.height, r);
  ctx.arcTo(b.x, b.y + b.height, b.x, b.y, r);
  ctx.arcTo(b.x, b.y, b.x + b.width, b.y, r);
  ctx.closePath();
}

function paintBackground(
  ctx: Ctx,
  layout: ShotLayout,
  ground: ShotGround,
  picture: Picture | null,
  makeCtx: MakeCtx,
) {
  const { width, height } = layout;
  if (ground.kind === 'clear') return;
  if (ground.kind === 'solid') {
    ctx.fillStyle = ground.color;
    ctx.fillRect(0, 0, width, height);
    return;
  }
  if (ground.kind === 'blur') {
    paintGround(ctx, { width, height, ground: 'photo' }, picture, makeCtx);
    return;
  }
  const mesh = MESHES[ground.id];
  ctx.fillStyle = mesh.base;
  ctx.fillRect(0, 0, width, height);
  const reach = Math.max(width, height) * 0.78;
  for (const [color, fx, fy] of mesh.blobs) {
    const g = ctx.createRadialGradient(fx * width, fy * height, 0, fx * width, fy * height, reach);
    g.addColorStop(0, fade(color, 0.95));
    g.addColorStop(0.55, fade(color, 0.28));
    g.addColorStop(1, fade(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
}

const DOTS = ['#FF6B8B', '#FFC857', '#3DDC97'];

function paintBar(ctx: Ctx, layout: ShotLayout, dark: boolean, address: string) {
  const { card, bar } = layout;
  ctx.fillStyle = dark ? '#1E1B33' : '#ECEAF5';
  ctx.fillRect(card.x, card.y, card.width, bar);
  const r = bar * 0.15;
  DOTS.forEach((color, i) => {
    ctx.beginPath();
    ctx.arc(card.x + bar * 0.62 + i * r * 3.3, card.y + bar / 2, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });
  const pill = {
    x: card.x + card.width * 0.27,
    y: card.y + bar * 0.22,
    width: card.width * 0.46,
    height: bar * 0.56,
  };
  roundRect(ctx, pill, pill.height / 2);
  ctx.fillStyle = dark ? '#2D2950' : '#ffffff';
  ctx.fill();
  const text = address.trim();
  if (!text) return;
  const size = bar * 0.3;
  ctx.font = `500 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = dark ? '#A3A3C2' : '#6b6890';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const room = pill.width - pill.height;
  let shown = text;
  while (shown.length > 1 && ctx.measureText(shown).width > room) shown = shown.slice(0, -2) + '…';
  ctx.fillText(shown, pill.x + pill.width / 2, pill.y + pill.height / 2 + size * 0.04);
}

function paintPhone(ctx: Ctx, layout: ShotLayout) {
  const { card, bezel, cardRadius } = layout;
  // Side buttons peek out of the body.
  ctx.fillStyle = '#2a2638';
  const bw = bezel * 0.4;
  ctx.fillRect(card.x - bw, card.y + card.height * 0.2, bw + 1, card.height * 0.08);
  ctx.fillRect(card.x - bw, card.y + card.height * 0.31, bw + 1, card.height * 0.08);
  ctx.fillRect(card.x + card.width - 1, card.y + card.height * 0.25, bw + 1, card.height * 0.12);
  roundRect(ctx, card, cardRadius);
  ctx.fillStyle = '#15131F';
  ctx.fill();
  ctx.lineWidth = Math.max(1, bezel * 0.18);
  ctx.strokeStyle = '#3a3550';
  roundRect(
    ctx,
    {
      x: card.x + ctx.lineWidth / 2,
      y: card.y + ctx.lineWidth / 2,
      width: card.width - ctx.lineWidth,
      height: card.height - ctx.lineWidth,
    },
    cardRadius,
  );
  ctx.stroke();
}

function paintIsland(ctx: Ctx, layout: ShotLayout) {
  const { shot } = layout;
  const h = Math.min(shot.width, shot.height) * 0.075;
  const w = h * 3.4;
  roundRect(
    ctx,
    { x: shot.x + (shot.width - w) / 2, y: shot.y + h * 0.4, width: w, height: h },
    h / 2,
  );
  ctx.fillStyle = '#0a0910';
  ctx.fill();
}

/**
 * Draw the whole framed screenshot. Works in the screenshot's pixels; `scale`
 * is canvas pixels per screenshot pixel (shadows are not scaled by transforms).
 * The page's preview and the worker both use this, so they always match.
 */
export function paintShot(
  ctx: Ctx,
  layout: ShotLayout,
  look: ShotLook,
  picture: Picture | null,
  makeCtx: MakeCtx,
  scale: number,
) {
  const { card, shot } = layout;
  ctx.save();
  paintBackground(ctx, layout, look.ground, picture, makeCtx);

  const s = clamp(look.shadow, 0, 1);
  if (s > 0) {
    const long = Math.max(card.width, card.height);
    ctx.save();
    ctx.shadowColor = `rgb(12 10 30 / ${0.18 + 0.34 * s})`;
    ctx.shadowBlur = s * 0.06 * long * scale;
    ctx.shadowOffsetY = s * 0.024 * long * scale;
    roundRect(ctx, card, layout.cardRadius);
    ctx.fillStyle = look.frame === 'phone' ? '#15131F' : '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  if (look.frame === 'phone') paintPhone(ctx, layout);

  ctx.save();
  if (look.frame === 'phone') roundRect(ctx, shot, layout.shotRadius);
  else roundRect(ctx, card, layout.cardRadius);
  ctx.clip();
  if (layout.bar) paintBar(ctx, layout, look.frame === 'browser-dark', look.address);
  ctx.imageSmoothingQuality = 'high';
  if (picture) ctx.drawImage(picture, shot.x, shot.y, shot.width, shot.height);
  else {
    ctx.fillStyle = '#d9d4ef';
    ctx.fillRect(shot.x, shot.y, shot.width, shot.height);
  }
  ctx.restore();

  if (look.frame === 'phone') paintIsland(ctx, layout);
  ctx.restore();
}
