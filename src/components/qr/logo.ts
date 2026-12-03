export interface QrLogo {
  name: string;
  /** The logo as a small PNG, so it can live inside the SVG too. */
  dataUrl: string;
  /** Width / height. */
  aspect: number;
  image: HTMLImageElement;
}

export const LOGO_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';
/** Plenty for a quarter of a 2048 px code. */
const MAX_EDGE = 512;

/** Read a logo picture the user picked and redraw it small, see-through parts kept. */
export async function loadLogo(file: File): Promise<QrLogo> {
  const url = URL.createObjectURL(file);
  try {
    const picked = new Image();
    picked.src = url;
    await picked.decode();
    const { naturalWidth: w, naturalHeight: h } = picked;
    if (!w || !h) throw new Error('empty picture');
    const k = Math.min(1, MAX_EDGE / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.drawImage(picked, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    const image = new Image();
    image.src = dataUrl;
    await image.decode();
    return { name: file.name, dataUrl, aspect: w / h, image };
  } finally {
    URL.revokeObjectURL(url);
  }
}
