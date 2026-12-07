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

export interface CompressWorkerRequest {
  file: File;
  level: CompressLevel;
}

export type CompressDone = CompressResult;

export type CompressReply = WorkerReply<CompressStage, CompressDone>;
