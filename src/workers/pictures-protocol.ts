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
