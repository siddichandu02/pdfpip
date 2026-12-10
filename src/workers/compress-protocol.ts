/*
 * Messages between the Compress PDF tool and its worker
 * (compress.worker.ts). The page sends the PDF and the chosen level; the
 * worker answers with progress through the real stages and then the smaller
 * PDF with its before and after sizes, or a plain error. Types only, so the
 * page and the worker agree on the shape without importing each other's
 * code.
 */
import type { CompressLevel, CompressResult, CompressStage } from '../lib/pdf/compress';
import type { WorkerReply } from './useWorkerJob';

/** The PDF to shrink and how hard to try. */
export interface CompressWorkerRequest {
  file: File;
  level: CompressLevel;
}

/** The smaller PDF and its before and after sizes. */
export type CompressDone = CompressResult;

/** Progress, the smaller PDF or an error, as the worker sends them. */
export type CompressReply = WorkerReply<CompressStage, CompressDone>;
