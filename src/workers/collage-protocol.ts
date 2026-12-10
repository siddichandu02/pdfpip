/*
 * Messages between the Collage tool and its worker (collage.worker.ts). The
 * page sends the decoded photos plus the layout plan (one frame per photo),
 * the canvas size and the output type; the worker answers with progress
 * through the real stages and then the finished collage's bytes, or a plain
 * error. Types only, so the page and the worker agree on the shape without
 * importing each other's code.
 */
import type { CollagePlan, CollageType } from '../lib/image/collage';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

/** Where each photo goes and how to save the collage. */
export interface CollageSettings {
  /** One frame per photo, in the same order as the files. */
  plan: CollagePlan;
  width: number;
  height: number;
  type: CollageType;
  name: string;
}

/** The photos as files, in frame order, plus the settings. */
export type CollageRequest = PreparedRequest<CollageSettings>;

/** Stages the worker reports, in order. */
export type CollageStage = 'reading' | 'working' | 'packing';

/** The finished collage, ready to download. */
export interface CollageDone {
  bytes: Uint8Array;
  mime: string;
  name: string;
  width: number;
  height: number;
  /** Saved smaller than asked, since the browser could not draw it at that size. */
  shrunk: boolean;
}

/** Progress, the collage or an error, as the worker sends them. */
export type CollageReply = WorkerReply<CollageStage, CollageDone>;
