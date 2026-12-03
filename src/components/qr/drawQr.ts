import type { Shot } from '../../lib/qr/check';
import { QUIET, type QrGrid } from '../../lib/qr/code';
import { eyesPath, logoBox, logoHole, modulesPath, qrSvg, type QrLook } from '../../lib/qr/picture';
import type { QrLogo } from './logo';

export interface QrDesign {
  text: string;
  grid: QrGrid;
  look: QrLook;
  logo: QrLogo | null;
}

export type PngSize = 512 | 1024 | 2048;

/** Draw the code into a square of `side` pixels, every module the same whole number of pixels. */
export function paintQr(
  ctx: CanvasRenderingContext2D,
  side: number,
  { grid, look, logo }: QrDesign,
) {
  const full = grid.size + QUIET * 2;
  const px = Math.max(1, Math.floor(side / full));
  const offset = Math.floor((side - px * grid.size) / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = look.paper;
  ctx.fillRect(0, 0, side, side);
  ctx.setTransform(px, 0, 0, px, offset, offset);
  ctx.fillStyle = look.ink;
  const hole = logo ? logoHole(grid.size) : undefined;
  ctx.fill(new Path2D(eyesPath(grid.size, look.shape) + modulesPath(grid, look.shape, hole)));
  if (logo && hole) {
    const b = logoBox(hole, logo.aspect);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(logo.image, b.x, b.y, b.w, b.h);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function canvasOf(side: number, design: QrDesign) {
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no canvas');
  paintQr(ctx, side, design);
  return { canvas, ctx };
}

/** A small picture of the code for the test scan, about as much as a phone camera sees. */
export function shootQr(design: QrDesign): Shot {
  const side = (design.grid.size + QUIET * 2) * 5;
  const { ctx } = canvasOf(side, design);
  return { data: ctx.getImageData(0, 0, side, side).data, width: side, height: side };
}

export interface DrawnQr {
  png: Blob;
  svg: string;
  shot: Shot;
}

/** The files to save, plus the picture to test scan. */
export async function drawQr(design: QrDesign, size: PngSize): Promise<DrawnQr> {
  const { canvas } = canvasOf(size, design);
  const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!png) throw new Error('no png');
  const svg = qrSvg(design.grid, design.look, design.logo ?? undefined);
  return { png, svg, shot: shootQr(design) };
}
