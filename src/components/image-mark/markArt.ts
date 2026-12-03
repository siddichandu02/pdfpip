import {
  DARK_INK,
  LIGHT_INK,
  dropWhite,
  hasWhiteCorners,
  lumaOf,
  type MarkArt,
  type PhotoMark,
} from '../../lib/image/photo-mark';
import { MARK_FONTS } from './fonts';

export type CanvasArt = MarkArt<HTMLCanvasElement>;

/** Wide enough for a page-wide mark on a big photo without going soft. */
const TEXT_WIDTH = 2400;
const MAX_LOGO_EDGE = 2000;

function newCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  return ctx ? { canvas, ctx } : null;
}

/** The words set in one colour, cropped close, with their shadow or outline. */
function drawWords(mark: PhotoMark, ink: string): HTMLCanvasElement | null {
  const text = mark.text.replace(/\s+/g, ' ').trim();
  const { family, weight } = MARK_FONTS[mark.font];
  const probe = newCanvas(1, 1);
  if (!text || !probe) return null;
  probe.ctx.font = `${weight} 100px ${family}`;
  const wide = Math.max(probe.ctx.measureText(text).width, 10);
  const px = Math.min(480, Math.max(40, (TEXT_WIDTH / wide) * 100));
  probe.ctx.font = `${weight} ${px}px ${family}`;
  const m = probe.ctx.measureText(text);
  const left = m.actualBoundingBoxLeft;
  const up = m.actualBoundingBoxAscent;
  const width = left + m.actualBoundingBoxRight;
  const height = up + m.actualBoundingBoxDescent;
  if (!(width > 0 && height > 0)) return null;

  const pad = Math.ceil(px * (mark.edge === 'none' ? 0.02 : mark.edge === 'shadow' ? 0.16 : 0.08));
  const made = newCanvas(width + pad * 2, height + pad * 2);
  if (!made) return null;
  const { canvas, ctx } = made;
  ctx.font = `${weight} ${px}px ${family}`;
  ctx.textBaseline = 'alphabetic';
  const against = lumaOf(ink) > 140 ? '16, 14, 30' : '255, 255, 255';
  const x = pad + left;
  const y = pad + up;
  if (mark.edge === 'outline') {
    ctx.lineJoin = 'round';
    ctx.lineWidth = px * 0.1;
    ctx.strokeStyle = `rgb(${against})`;
    ctx.strokeText(text, x, y);
  }
  if (mark.edge === 'shadow') {
    ctx.shadowColor = `rgba(${against}, 0.65)`;
    ctx.shadowBlur = px * 0.1;
    ctx.shadowOffsetY = px * 0.03;
  }
  ctx.fillStyle = ink;
  ctx.fillText(text, x, y);
  return canvas;
}

/** Draw the words in the colours they need. Waits for the font first. */
export async function wordsArt(mark: PhotoMark): Promise<CanvasArt | null> {
  const { family, weight } = MARK_FONTS[mark.font];
  try {
    await document.fonts?.load(`${weight} 100px ${family}`, mark.text || 'A');
  } catch {
    // Falls back to the browser's own face.
  }
  const auto = mark.ink === 'auto';
  const light = drawWords(mark, auto ? LIGHT_INK : mark.ink);
  if (!light) return null;
  return { light, dark: auto ? drawWords(mark, DARK_INK) : null };
}

export interface MarkLogo {
  name: string;
  /** As picked, and with its white background taken out when it has one. */
  plain: HTMLCanvasElement;
  cut: HTMLCanvasElement | null;
}

export const LOGO_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';

/** Read a logo the user picked. Throws when it is not a picture. */
export async function loadMarkLogo(file: File): Promise<MarkLogo> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const svg = /svg/i.test(file.type) || /\.svg$/i.test(file.name);
    // An SVG has no pixels of its own, so draw it big. Some have no size at all.
    const w = img.naturalWidth || (svg ? 300 : 0);
    const h = img.naturalHeight || (svg ? 300 : 0);
    if (!w || !h) throw new Error('empty picture');
    const fit = MAX_LOGO_EDGE / Math.max(w, h);
    const k = svg ? fit : Math.min(1, fit);
    const made = newCanvas(w * k, h * k);
    if (!made) throw new Error('no canvas');
    const { canvas, ctx } = made;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let cut: HTMLCanvasElement | null = null;
    if (hasWhiteCorners(data.data, canvas.width, canvas.height)) {
      const copy = newCanvas(canvas.width, canvas.height);
      if (copy) {
        dropWhite(data.data);
        copy.ctx.putImageData(data, 0, 0);
        cut = copy.canvas;
      }
    }
    return { name: file.name, plain: canvas, cut };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no png'))), 'image/png'),
  );

/** The art as PNGs, ready to send to the worker. */
export async function artBlobs(art: CanvasArt): Promise<MarkArt<Blob>> {
  return { light: await toPng(art.light), dark: art.dark ? await toPng(art.dark) : null };
}
