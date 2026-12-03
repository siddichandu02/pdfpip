import type { OcrPicture, OcrResult } from '../lib/ocr/engine';
import type { LangPack } from '../lib/ocr/langData';
import type { WorkerReply } from './useWorkerJob';

export interface OcrWorkerRequest {
  pictures: OcrPicture[];
  packs: LangPack[];
}

export type OcrDone = OcrResult;

export type OcrReply = WorkerReply<'working' | 'packing', OcrDone>;
