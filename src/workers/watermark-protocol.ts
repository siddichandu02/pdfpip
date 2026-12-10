/*
 * Messages between the Watermark PDF tool and its worker
 * (watermark.worker.ts). The page sends the PDF plus the watermark's
 * settings (and its picture, if it has one); the worker answers with
 * progress through the real stages and then the marked PDF, or a plain
 * error. Types only, so the page and the worker agree on the shape without
 * importing each other's code.
 */
import type { MarkImage, MarkResult, MarkStage } from '../lib/pdf/watermark';
import type { MarkOptions } from '../lib/pdf/watermark-layout';
import type { WorkerReply } from './useWorkerJob';

/** The PDF, how the watermark looks, and its picture when it is one. */
export interface WatermarkWorkerRequest {
  file: File;
  options: MarkOptions;
  image?: MarkImage;
}

/** The watermarked copy, ready to download. */
export type WatermarkDone = MarkResult;

/** Progress, the watermarked copy or an error, as the worker sends them. */
export type WatermarkReply = WorkerReply<MarkStage, WatermarkDone>;
