/*
 * Messages between the Images to GIF tool and its worker (gif.worker.ts).
 * The page sends the decoded photos in play order plus the look (timing,
 * loop, size); the worker answers with progress through the real stages and
 * then the GIF's bytes and its size, or a plain error. Types only, so the
 * page and the worker agree on the shape without importing each other's
 * code.
 */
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
