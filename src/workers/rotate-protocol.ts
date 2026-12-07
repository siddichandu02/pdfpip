/*
 * Messages between the Rotate PDF tool and its worker (rotate.worker.ts).
 * The page sends the PDF plus how far to turn each page (and which to drop);
 * the worker answers with progress through the real stages and then the
 * rotated PDF, or a plain error. Types only, so the page and the worker
 * agree on the shape without importing each other's code.
 */
import type { PageEdit, RotateResult, RotateStage } from '../lib/pdf/rotate';
import type { WorkerReply } from './useWorkerJob';

export interface RotateWorkerRequest {
  file: File;
  edits: PageEdit[];
}

export type RotateDone = RotateResult;

export type RotateReply = WorkerReply<RotateStage, RotateDone>;
