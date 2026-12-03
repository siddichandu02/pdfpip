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
