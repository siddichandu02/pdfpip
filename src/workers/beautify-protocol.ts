/*
 * Messages between the Screenshot beautifier tool and its worker
 * (beautify.worker.ts). The page sends the decoded screenshot plus the look
 * (background, frame, padding), the pixel scale and the output type; the
 * worker answers with progress through the real stages and then the finished
 * picture's bytes, or a plain error. Types only, so the page and the worker
 * agree on the shape without importing each other's code.
 */
import type { ShotLook } from '../lib/image/beautify';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

export type BeautifyType = 'image/png' | 'image/jpeg';

export interface BeautifySettings {
  look: ShotLook;
  /** 1 keeps the screenshot's own pixels, 2 doubles them for sharp text on big screens. */
  scale: number;
  type: BeautifyType;
  name: string;
}

export type BeautifyRequest = PreparedRequest<BeautifySettings>;

export type BeautifyStage = 'reading' | 'working' | 'packing';

export interface BeautifyDone {
  bytes: Uint8Array;
  mime: string;
  name: string;
  width: number;
  height: number;
  /** Saved smaller than asked, since the browser could not draw it at that size. */
  shrunk: boolean;
}

export type BeautifyReply = WorkerReply<BeautifyStage, BeautifyDone>;
