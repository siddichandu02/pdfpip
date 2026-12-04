import type { CollagePlan, CollageType } from '../lib/image/collage';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

export interface CollageSettings {
  /** One frame per photo, in the same order as the files. */
  plan: CollagePlan;
  width: number;
  height: number;
  type: CollageType;
  name: string;
}

export type CollageRequest = PreparedRequest<CollageSettings>;

export type CollageStage = 'reading' | 'working' | 'packing';

export interface CollageDone {
  bytes: Uint8Array;
  mime: string;
  name: string;
  width: number;
  height: number;
  /** Saved smaller than asked, since the browser could not draw it at that size. */
  shrunk: boolean;
}

export type CollageReply = WorkerReply<CollageStage, CollageDone>;
