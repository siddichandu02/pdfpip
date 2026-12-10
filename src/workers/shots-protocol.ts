/*
 * Messages between the PDF to images tool and its worker (shots.worker.ts).
 * The page sends the pages already drawn as pictures plus the ZIP's name;
 * the worker answers with progress through the real stages and then one
 * picture or a ZIP, or a plain error. Types only, so the page and the worker
 * agree on the shape without importing each other's code.
 */
import type { PackedShots, PageShot, ShotStage } from '../lib/pdf/pack-images';
import type { WorkerReply } from './useWorkerJob';

/** The pages already drawn as pictures by the page, and the name of the ZIP. */
export interface ShotsWorkerRequest {
  shots: PageShot[];
  zipName: string;
}

/** The pictures (one file or a ZIP), ready to download. */
export type ShotsDone = PackedShots;

/** Progress, the pictures or an error, as the worker sends them. */
export type ShotsReply = WorkerReply<ShotStage, ShotsDone>;
