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
