/*
 * Messages between the Watermark image tool and its worker (mark-
 * photos.worker.ts). The page sends the decoded photos plus the mark's
 * settings and its artwork, drawn flat by the page (which has the fonts);
 * the worker answers with progress through the real stages and then the
 * marked photo or a ZIP, or a plain error. Types only, so the page and the
 * worker agree on the shape without importing each other's code.
 */
import type { MarkArt, PhotoMark } from '../lib/image/photo-mark';
import type { MarkPhotosResult, MarkPhotosStage } from '../lib/image/mark-photos';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

export interface MarkPhotosSettings {
  mark: PhotoMark;
  /** The mark drawn flat by the page (which has the fonts), as PNGs. */
  art: MarkArt<Blob>;
}

export type MarkPhotosRequest = PreparedRequest<MarkPhotosSettings>;

export type MarkPhotosDone = MarkPhotosResult;

export type MarkPhotosReply = WorkerReply<MarkPhotosStage, MarkPhotosDone>;
