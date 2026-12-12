// Photo watermark batch: draws the mark (text or logo, placed by
// photo-mark.ts) on every photo at full size in the Watermark image worker,
// skips any that cannot be opened and zips several results. Painting and
// encoding are passed in, so tests can run it without a canvas.

import JSZip from 'jszip';
import type { Encoded, ImageEncoder, PhotoPainter, SkippedImage, SourceImage } from './compress';
import { byteSize } from './compress';
import { uniqueNames } from './compress-names';
import { isHeic } from './convert-names';
import { markedPhotoName } from './photo-mark';
import { resizeOutputType } from './resize-names';

/** The steps a photo watermark run reports, in order: reading, marking, packing. */
export type MarkPhotosStage = 'reading' | 'working' | 'packing';

/** A photo ready to draw. HEIC photos arrive already decoded, under their own name. */
export interface MarkSource extends SourceImage {
  /** Size of the file the person picked, before any decoding. */
  size?: number;
  /** The HEIC photo could not be decoded before it got here. */
  undecoded?: boolean;
}

/** One photo with the watermark on. `before` and `after` are file sizes in bytes. */
export interface MarkedPhoto {
  name: string;
  before: number;
  after: number;
  /** Saved smaller than the original, since the browser could not draw it at full size. */
  shrunk?: boolean;
}

/** The finished watermark run: the file to save, one entry per photo, and the ones skipped. */
export interface MarkPhotosResult {
  /** One photo, or a ZIP when there are several. */
  bytes: Uint8Array;
  name: string;
  mime: string;
  items: MarkedPhoto[];
  skipped: SkippedImage[];
}

export class MarkPhotosError extends Error {
  constructor(
    message: string,
    readonly fileName?: string,
  ) {
    super(message);
    this.name = 'MarkPhotosError';
  }
}

export const MARK_QUALITY = 0.93;
export const MARK_ZIP_NAME = 'watermarked-photos.zip';

function failReason(source: MarkSource): string {
  return isHeic(source)
    ? 'This HEIC photo could not be read. It may be damaged, or use a variant this browser cannot decode.'
    : 'It could not be opened. It may be damaged or not really an image.';
}

/**
 * Put the mark on every photo, at full size. A photo that cannot be opened is
 * skipped and named, so one bad file never sinks the batch. Several photos
 * come back in one ZIP.
 */
export async function markPhotos(
  sources: readonly MarkSource[],
  paint: PhotoPainter,
  encode: ImageEncoder,
  onProgress: (p: { stage: MarkPhotosStage; progress: number }) => void = () => {},
): Promise<MarkPhotosResult> {
  if (sources.length === 0) throw new MarkPhotosError('Add at least one photo.');
  onProgress({ stage: 'reading', progress: 0.05 });

  const done: { item: MarkedPhoto; bytes: Uint8Array; mime: string }[] = [];
  const skipped: SkippedImage[] = [];

  for (const [i, source] of sources.entries()) {
    let encoded: Encoded | null = null;
    if (!source.undecoded) {
      try {
        encoded = await encode(source, {
          type: resizeOutputType(source),
          quality: MARK_QUALITY,
          maxEdge: null,
          paint,
        });
      } catch {
        encoded = null;
      }
    }
    if (encoded) {
      done.push({
        item: {
          name: markedPhotoName(source.name, encoded.mime),
          before: source.size ?? byteSize(source.bytes),
          after: encoded.bytes.byteLength,
          ...(encoded.shrunk ? { shrunk: true } : {}),
        },
        bytes: encoded.bytes,
        mime: encoded.mime,
      });
    } else {
      skipped.push({ name: source.name, reason: failReason(source) });
    }
    onProgress({ stage: 'working', progress: 0.1 + (0.75 * (i + 1)) / sources.length });
  }

  if (done.length === 0) {
    const only = sources.length === 1 ? sources[0] : undefined;
    throw new MarkPhotosError(
      only
        ? `${only.name} could not be watermarked. ${failReason(only)}`
        : 'None of these photos could be opened. They may be damaged or not really images.',
      only?.name,
    );
  }

  const single = done.length === 1 ? done[0] : undefined;
  if (single) {
    onProgress({ stage: 'packing', progress: 1 });
    return {
      bytes: single.bytes,
      name: single.item.name,
      mime: single.mime,
      items: [single.item],
      skipped,
    };
  }

  onProgress({ stage: 'packing', progress: 0.9 });
  const zip = new JSZip();
  const names = uniqueNames(done.map((d) => d.item.name));
  const items = done.map((d, i) => ({ ...d.item, name: names[i] ?? d.item.name }));
  done.forEach((d, i) =>
    zip.file(items[i]?.name ?? d.item.name, d.bytes, { compression: 'STORE' }),
  );
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  onProgress({ stage: 'packing', progress: 1 });
  return { bytes, name: MARK_ZIP_NAME, mime: 'application/zip', items, skipped };
}
