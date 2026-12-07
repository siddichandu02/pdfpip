/*
 * Messages between the PDF to images tool and its worker (shots.worker.ts).
 * The page sends the pages already drawn as pictures plus the ZIP's name;
 * the worker answers with progress through the real stages and then one
 * picture or a ZIP, or a plain error. Types only, so the page and the worker
 * agree on the shape without importing each other's code.
 */
import type { PackedShots, PageShot, ShotStage } from '../lib/pdf/pack-images';
import type { WorkerReply } from './useWorkerJob';

export interface ShotsWorkerRequest {
  shots: PageShot[];
  zipName: string;
}

export type ShotsDone = PackedShots;

export type ShotsReply = WorkerReply<ShotStage, ShotsDone>;
