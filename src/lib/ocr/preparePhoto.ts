import { isHeic } from '../image/convert-names';
import { decodeHeicOnce } from '../image/heic';
import type { OcrPicture } from './engine';

/** Quarter turns to the right. */
export type Turn = 0 | 1 | 2 | 3;

export const turnRight = (turn: Turn): Turn => ((turn + 1) % 4) as Turn;

/** Small writing reads best at about this many pixels on the long side. */
const GOOD_EDGE = 1600;
/** Beyond this, reading only gets slower. */
const MAX_EDGE = 3000;
const MAX_GROW = 2;

/** The size a photo is read at: big ones come down, small screenshots go up. */
export function readingSize(width: number, height: number) {
  const edge = Math.max(width, height);
  let scale = 1;
  if (edge > MAX_EDGE) scale = MAX_EDGE / edge;
  else if (edge < GOOD_EDGE) scale = Math.min(MAX_GROW, GOOD_EDGE / edge);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.95));

/** Draw a photo upright on white, turned the way the visitor chose, at a good reading size. */
export async function preparePhoto(file: File, turn: Turn): Promise<OcrPicture> {
  const source = isHeic(file) ? await decodeHeicOnce(file) : file;
  const url = URL.createObjectURL(source);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const size = readingSize(img.naturalWidth, img.naturalHeight);
    const sideways = turn % 2 === 1;
    const canvas = document.createElement('canvas');
    canvas.width = sideways ? size.height : size.width;
    canvas.height = sideways ? size.width : size.height;
    const { width, height } = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(width / 2, height / 2);
    ctx.rotate((turn * Math.PI) / 2);
    ctx.drawImage(img, -size.width / 2, -size.height / 2, size.width, size.height);
    const blob = await toBlob(canvas, source.type === 'image/jpeg' ? 'image/jpeg' : 'image/png');
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) throw new Error('no canvas');
    return { name: file.name, blob, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}
