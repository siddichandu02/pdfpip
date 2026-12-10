/*
 * Messages between the Image to text tool and its worker (ocr.worker.ts).
 * The page sends the pictures to read and the language packs to read them
 * with; the worker answers with progress through the real stages and then
 * the text found, or a plain error. Types only, so the page and the worker
 * agree on the shape without importing each other's code.
 */
import type { OcrPicture, OcrResult } from '../lib/ocr/engine';
import type { LangPack } from '../lib/ocr/langData';
import type { WorkerReply } from './useWorkerJob';

/** The pictures to read and the language packs to read them with. */
export interface OcrWorkerRequest {
  pictures: OcrPicture[];
  packs: LangPack[];
}

/** The text found on each picture. */
export type OcrDone = OcrResult;

/** Progress, the text or an error, as the worker sends them. */
export type OcrReply = WorkerReply<'working' | 'packing', OcrDone>;
