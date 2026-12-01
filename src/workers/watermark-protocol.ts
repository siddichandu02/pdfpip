import type { MarkImage, MarkResult, MarkStage } from '../lib/pdf/watermark';
import type { MarkOptions } from '../lib/pdf/watermark-layout';
import type { WorkerReply } from './useWorkerJob';

export interface WatermarkWorkerRequest {
  file: File;
  options: MarkOptions;
  image?: MarkImage;
}

export type WatermarkDone = MarkResult;

export type WatermarkReply = WorkerReply<MarkStage, WatermarkDone>;
