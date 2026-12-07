/*
 * Messages between the QR code maker tool and its worker (qr.worker.ts). The
 * page sends quick test scans while the code is designed, then the final PNG
 * and SVG; the worker answers with progress through the real stages and then
 * whether each scan read back the right text, then the files, or a plain
 * error. Types only, so the page and the worker agree on the shape without
 * importing each other's code.
 */
import type { Shot } from '../lib/qr/check';
import type { WorkerReply } from './useWorkerJob';

/** A quick test scan while the code is being designed. */
export interface QrCheckRequest {
  op: 'check';
  id: number;
  shot: Shot;
  text: string;
}

/** The last test scan before the files are handed over. */
export interface QrFinishRequest {
  op: 'finish';
  name: string;
  png: Blob;
  svg: string;
  shot: Shot;
  text: string;
}

export type QrWorkerRequest = QrCheckRequest | QrFinishRequest;

export interface QrChecked {
  type: 'checked';
  id: number;
  scans: boolean;
}

export interface QrDone {
  name: string;
  png: Blob;
  svg: string;
  scans: boolean;
}

export type QrReply = WorkerReply<'reading' | 'working' | 'packing', QrDone>;
