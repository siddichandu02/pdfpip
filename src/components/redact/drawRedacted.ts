import { renderScale } from '../../lib/pdf/page-images';
import type { PagePicture } from '../../lib/pdf/redact';
import { markedPages, pixelRect, type RedactBox } from '../../lib/pdf/redact-boxes';
import { loadPdfJs } from '../drop/preview';
import { LockedPdfError, type DrawProgress } from '../pdf-images/drawPages';

/** Sharp enough to print, small enough to mail. */
const DPI = 200;
const QUALITY = 0.9;

/**
 * Draw every covered page and paint its boxes solid black, right into the
 * pixels. From here on, what was under a box does not exist in the picture.
 */
export async function drawRedacted(
  file: File,
  boxes: readonly RedactBox[],
  onProgress: (p: DrawProgress) => void,
  stale: () => boolean = () => false,
): Promise<PagePicture[]> {
  onProgress({ stage: 'reading', progress: 0 });
  const { pdfjs, worker } = await loadPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data, worker });
  try {
    const doc = await task.promise.catch((err: unknown) => {
      if (err instanceof Error && err.name === 'PasswordException') throw new LockedPdfError();
      throw err;
    });
    onProgress({ stage: 'reading', progress: 1 });
    const pages = markedPages(boxes);
    const pictures: PagePicture[] = [];
    for (const [i, n] of pages.entries()) {
      if (stale()) return pictures;
      const page = await doc.getPage(n);
      const { width, height } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: renderScale(width, height, DPI) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no canvas');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      page.cleanup();
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalAlpha = 1;
      context.globalCompositeOperation = 'source-over';
      context.fillStyle = '#000000';
      for (const box of boxes) {
        if (box.page !== n) continue;
        const r = pixelRect(box, canvas.width, canvas.height);
        context.fillRect(r.x, r.y, r.w, r.h);
      }
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', QUALITY),
      );
      // Let go of the pixels before drawing the next page.
      canvas.width = 0;
      canvas.height = 0;
      if (!blob) throw new Error('no canvas');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      pictures.push({ page: n, bytes, width, height });
      onProgress({ stage: 'working', progress: (i + 1) / pages.length, page: n });
    }
    return pictures;
  } finally {
    void task.destroy();
  }
}
