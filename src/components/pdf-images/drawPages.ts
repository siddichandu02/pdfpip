import type { PageShot } from '../../lib/pdf/pack-images';
import { MIME, pageImageName, renderScale, type PageImageOptions } from '../../lib/pdf/page-images';
import { loadPdfJs } from '../drop/preview';

/** Thrown when the PDF needs a password, so the page can say so plainly. */
export class LockedPdfError extends Error {
  constructor() {
    super('This PDF is locked with a password. Unlock it first, then add it again.');
    this.name = 'LockedPdfError';
  }
}

export interface DrawProgress {
  stage: 'reading' | 'working';
  /** How far through the stage, 0 to 1. */
  progress: number;
  /** The page just finished, 1-based, once drawing has started. */
  page?: number;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Draw the chosen pages as pictures with pdf.js. Reading the PDF happens in
 * pdf.js's own worker; each page is drawn one at a time so memory stays low,
 * and the canvas is emptied straight after. `stale` lets a reset stop it.
 */
export async function drawPages(
  file: File,
  pages: readonly number[],
  options: PageImageOptions,
  onProgress: (p: DrawProgress) => void,
  stale: () => boolean = () => false,
): Promise<PageShot[]> {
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
    const type = MIME[options.format];
    const shots: PageShot[] = [];
    for (const [i, n] of pages.entries()) {
      if (stale()) return shots;
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const scale = renderScale(base.width, base.height, options.dpi);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no canvas');
      // Paper is white; JPG has no see-through areas, and PNG should look like the page.
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      page.cleanup();
      const blob = await canvasToBlob(canvas, type, options.quality);
      const { width, height } = canvas;
      // Let go of the pixels before drawing the next page.
      canvas.width = 0;
      canvas.height = 0;
      if (!blob) throw new Error('no canvas');
      shots.push({
        name: pageImageName(file.name, n, doc.numPages, options.format),
        bytes: new Uint8Array(await blob.arrayBuffer()),
        mime: blob.type || type,
        width,
        height,
      });
      onProgress({ stage: 'working', progress: (i + 1) / pages.length, page: n });
    }
    return shots;
  } finally {
    void task.destroy();
  }
}
