/*
 * Messages between the Extract images tool and its worker
 * (pictures.worker.ts). The page sends either a scan that lists a PDF's
 * images with small previews or the keys of the images to save; the worker
 * answers with progress through the real stages and then the list, or the
 * saved images (zipped when there are several), or a plain error. Types
 * only, so the page and the worker agree on the shape without importing each
 * other's code.
 */
import type { ExtractStage, ScanResult } from '../lib/pdf/extract-images';
import type { PackedShots } from '../lib/pdf/pack-images';
import type { WorkerReply } from './useWorkerJob';

/** Look through a PDF and list its images with small previews. */
export interface ScanRequest {
  op: 'scan';
  file: File;
}

/** Save the chosen images (by key), zipped when there are several. */
export interface ExtractRequest {
  op: 'extract';
  file: File;
  keys: string[];
}

export type PicturesWorkerRequest = ScanRequest | ExtractRequest;

export type ScanReply = WorkerReply<'reading', ScanResult>;

export type ExtractDone = PackedShots;

export type ExtractReply = WorkerReply<ExtractStage, ExtractDone>;
