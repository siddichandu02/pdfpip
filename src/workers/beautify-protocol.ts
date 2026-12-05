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
