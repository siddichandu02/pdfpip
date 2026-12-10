/*
 * Messages between the Compress image tool and its worker (image-
 * compress.worker.ts). The page sends either the decoded photos to compress
 * or a single photo to re-save as a preview; the worker answers with
 * progress through the real stages and then the smaller photo or ZIP, or the
 * preview, or a plain error. Types only, so the page and the worker agree on
 * the shape without importing each other's code.
 */
import type {
  Encoded,
  ImageCompressResult,
  ImageCompressSettings,
  ImageCompressStage,
} from '../lib/image/compress';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

/** Compress every file and hand back one photo or a ZIP. HEIC photos come decoded. */
export interface ImageCompressWorkerRequest extends PreparedRequest<ImageCompressSettings> {
  kind?: 'run';
}

/** Re-save one photo so the page can show it next to the original. */
export interface ImagePreviewRequest {
  kind: 'preview';
  id: number;
  file: File;
  settings: ImageCompressSettings;
  /** What the photo was before the page decoded it (HEIC), when that differs from `file.type`. */
  sourceType?: string;
}

/** The smaller photos (one file or a ZIP) and their before and after sizes. */
export type ImageCompressDone = ImageCompressResult;

/** Progress, the smaller photos or an error, as the worker sends them. */
export type ImageCompressReply = WorkerReply<ImageCompressStage, ImageCompressDone>;

/** The re-saved preview for request `id`, or word that it could not be made. */
export type ImagePreviewReply =
  ({ type: 'preview'; id: number } & Encoded) | { type: 'preview-error'; id: number };
