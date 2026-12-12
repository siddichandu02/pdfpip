// Compress image batch: re-saves each photo at the chosen quality and size
// in the Compress image worker, keeps the original when that would come out
// smaller, and zips several results. Encoding is passed in, so tests can run
// it without a canvas. Settings and names live in compress-names.ts.

import JSZip from 'jszip';
import {
  compressedImageName,
  outputType,
  sourceType,
  uniqueNames,
  type ImageCompressSettings,
} from './compress-names';
import type { CropBox } from './resize-names';

export * from './compress-names';

/** The steps a compress run reports, in order: reading the photos, making smaller copies, packing the result. */
export type ImageCompressStage = 'reading' | 'working' | 'packing';

/**
 * A picked photo as the worker gets it: its file name, MIME type and bytes.
 * Workers pass the picked file itself (a Blob), so a photo is only read into
 * memory when its turn comes; tests pass plain bytes.
 */
export interface SourceImage {
  name: string;
  type: string;
  bytes: ArrayBuffer | Blob;
}

/** Size in bytes of a photo's data, whether it is read yet or not. */
export function byteSize(bytes: ArrayBuffer | Blob): number {
  return bytes instanceof Blob ? bytes.size : bytes.byteLength;
}

/** The photo's data as bytes, reading the file if it has not been read yet. */
export async function readBytes(bytes: ArrayBuffer | Blob): Promise<Uint8Array> {
  return new Uint8Array(bytes instanceof Blob ? await bytes.arrayBuffer() : bytes);
}

/** A photo to shrink. HEIC photos arrive already decoded, under their own name. */
export interface CompressSource extends SourceImage {
  /** Size as picked, when `bytes` is a decoded copy. */
  size?: number;
}

/** Draws on top of a photo that is already on the canvas at its final size. */
export type PhotoPainter = (
  ctx: OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
) => void;

/**
 * How to save one photo again: the MIME type to write, the quality (0 to 1)
 * and the longest edge in pixels (null keeps the size), plus optional crop,
 * exact size, per-photo fit and an overlay to paint on.
 */
export interface EncodeRequest {
  type: string;
  quality: number;
  maxEdge: number | null;
  /** Keep only this part of the photo, as shares of its size. */
  crop?: CropBox;
  /** Exact output size in pixels; `maxEdge` is ignored when set. */
  size?: { width: number; height: number };
  /**
   * Work out the crop and size once the photo's real (upright) size is known.
   * Used for batches, where every photo has its own shape. Wins over `crop` and `size`.
   */
  fit?: (
    srcW: number,
    srcH: number,
  ) => { crop: CropBox | null; size: { width: number; height: number } };
  /** Draw something over the photo before it is saved, such as a watermark. */
  paint?: PhotoPainter;
}

/** One photo saved again by an `ImageEncoder`: its bytes and the size it came out at. */
export interface Encoded {
  bytes: Uint8Array;
  /** What the browser actually wrote; it may fall back to PNG for WebP. */
  mime: string;
  width: number;
  height: number;
  /** Size before any resize, after the EXIF turn. */
  sourceWidth: number;
  sourceHeight: number;
  /** Drawn smaller than asked because the browser could not hold it at full size. */
  shrunk?: boolean;
}

/** Draws and re-saves one photo. The worker passes an OffscreenCanvas one. */
export type ImageEncoder = (source: SourceImage, request: EncodeRequest) => Promise<Encoded>;

/** What happened to one photo in a compress run. `before` and `after` are file sizes in bytes. */
export interface CompressedImage {
  name: string;
  type: string;
  before: number;
  after: number;
  /** The new copy was not smaller, so the original went in instead. */
  kept: boolean;
  /** Saved smaller than asked, since the browser could not draw it at full size. */
  shrunk?: boolean;
}

/** A photo that could not be read or saved, and a short reason to show the person. */
export interface SkippedImage {
  name: string;
  reason: string;
}

/**
 * The finished compress run: the file to save, one entry per photo and the
 * ones skipped, with the total size in bytes before and after.
 */
export interface ImageCompressResult {
  /** One photo, or a ZIP when there are several. */
  bytes: Uint8Array;
  name: string;
  mime: string;
  items: CompressedImage[];
  skipped: SkippedImage[];
  before: number;
  after: number;
}

/** A progress report from the compress worker: the stage, and how far through it (0 to 1). */
export interface ImageCompressProgress {
  stage: ImageCompressStage;
  progress: number;
}

export class ImageCompressError extends Error {
  constructor(
    message: string,
    readonly fileName?: string,
  ) {
    super(message);
    this.name = 'ImageCompressError';
  }
}

export const ZIP_NAME = 'compressed-photos.zip';

const isHeic = (s: SourceImage) => sourceType(s) === 'image/heic';

/** Plain reason a photo could not be opened. */
export function unreadableReason(source: SourceImage): string {
  return isHeic(source)
    ? 'This HEIC photo could not be read. It may be damaged, or use a variant this browser cannot decode.'
    : 'It could not be opened. It may be damaged or not really an image.';
}

/**
 * Re-save every photo at the chosen quality and size. A photo that cannot be
 * opened is skipped and named, so one bad file never sinks the batch. When a
 * re-saved copy comes out bigger and nothing else changed, the original is
 * kept instead.
 */
export async function compressImages(
  sources: readonly CompressSource[],
  settings: ImageCompressSettings,
  encode: ImageEncoder,
  onProgress: (p: ImageCompressProgress) => void = () => {},
): Promise<ImageCompressResult> {
  if (sources.length === 0) throw new ImageCompressError('Add at least one photo.');
  onProgress({ stage: 'reading', progress: 0.05 });

  const done: { item: CompressedImage; bytes: Uint8Array }[] = [];
  const skipped: SkippedImage[] = [];

  for (const [i, source] of sources.entries()) {
    const heic = isHeic(source);
    const type = outputType(sourceType(source), settings.format);
    let encoded: Encoded | null = null;
    try {
      encoded = await encode(source, {
        type,
        quality: settings.quality,
        maxEdge: settings.maxEdge,
      });
    } catch {
      skipped.push({ name: source.name, reason: unreadableReason(source) });
    }
    if (encoded) {
      const before = source.size ?? byteSize(source.bytes);
      const resized =
        encoded.width !== encoded.sourceWidth || encoded.height !== encoded.sourceHeight;
      // A HEIC photo is never kept: the point is a copy every app can open.
      const keep =
        !heic && !resized && encoded.mime === source.type && encoded.bytes.byteLength >= before;
      const bytes = keep ? await readBytes(source.bytes) : encoded.bytes;
      done.push({
        item: {
          name: keep ? source.name : compressedImageName(source.name, encoded.mime),
          type: keep ? source.type : encoded.mime,
          before,
          after: bytes.byteLength,
          kept: keep,
          ...(!keep && encoded.shrunk ? { shrunk: true } : {}),
        },
        bytes,
      });
    }
    onProgress({ stage: 'working', progress: 0.1 + (0.75 * (i + 1)) / sources.length });
  }

  if (done.length === 0) {
    const only = sources.length === 1 ? sources[0] : undefined;
    throw new ImageCompressError(
      only
        ? `${only.name} could not be compressed. ${unreadableReason(only)}`
        : 'None of these photos could be opened. They may be damaged, or in a format this browser cannot read.',
      only?.name,
    );
  }

  const before = done.reduce((n, d) => n + d.item.before, 0);
  const after = done.reduce((n, d) => n + d.item.after, 0);
  const items = done.map((d) => d.item);

  const single = done.length === 1 ? done[0] : undefined;
  if (single) {
    onProgress({ stage: 'packing', progress: 1 });
    return {
      bytes: single.bytes,
      name: single.item.name,
      mime: single.item.type,
      items,
      skipped,
      before,
      after,
    };
  }

  onProgress({ stage: 'packing', progress: 0.9 });
  const zip = new JSZip();
  const names = uniqueNames(items.map((i) => i.name));
  // Photos are already compressed; storing them is as small and much faster.
  done.forEach((d, i) => zip.file(names[i] as string, d.bytes, { compression: 'STORE' }));
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  onProgress({ stage: 'packing', progress: 1 });
  return { bytes, name: ZIP_NAME, mime: 'application/zip', items, skipped, before, after };
}
