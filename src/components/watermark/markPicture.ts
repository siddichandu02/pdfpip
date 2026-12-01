import type { MarkImage } from '../../lib/pdf/watermark';

export interface MarkPicture {
  name: string;
  /** Object URL for the preview; revoke when done. */
  url: string;
  /** Width / height. */
  aspect: number;
  image: MarkImage;
}

export const PICTURE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';

const isPng = (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isJpg = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

function naturalSize(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('not a picture'));
    img.src = url;
  });
}

/** Redraw a picture PDFs can't hold (WebP, GIF) as a PNG, keeping see-through parts. */
async function asPng(url: string, width: number, height: number): Promise<Uint8Array> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  ctx.drawImage(img, 0, 0);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) throw new Error('no png');
  return new Uint8Array(await blob.arrayBuffer());
}

/** Read a logo or stamp picture the user picked, ready for the preview and the worker. */
export async function loadMarkPicture(file: File): Promise<MarkPicture> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const url = URL.createObjectURL(file);
  try {
    const { width, height } = await naturalSize(url);
    if (!width || !height) throw new Error('empty picture');
    const image: MarkImage = isPng(bytes)
      ? { bytes, type: 'png' }
      : isJpg(bytes)
        ? { bytes, type: 'jpg' }
        : { bytes: await asPng(url, width, height), type: 'png' };
    return { name: file.name, url, aspect: width / height, image };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}
