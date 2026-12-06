import type { GifLook } from '../lib/image/gif';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

export interface GifSettings {
  look: GifLook;
  /** Size of every frame, in pixels. */
  width: number;
  height: number;
  name: string;
}

/** One file per photo, in the order they play. */
export type GifRequest = PreparedRequest<GifSettings>;

export type GifStage = 'reading' | 'working' | 'packing';

export interface GifDone {
  bytes: Uint8Array;
  name: string;
  width: number;
  height: number;
  /** Frames written, counting the way back when bouncing. */
  frames: number;
  /** Length of one pass, in ms. */
  duration: number;
}

export type GifReply = WorkerReply<GifStage, GifDone>;
