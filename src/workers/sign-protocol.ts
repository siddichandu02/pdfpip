/*
 * Messages between the Sign PDF tool and its worker (sign.worker.ts). The
 * page sends the PDF, the signature as a transparent PNG, where it goes and
 * on which pages; the worker answers with progress through the real stages
 * and then the signed PDF, or a plain error. Types only, so the page and the
 * worker agree on the shape without importing each other's code.
 */
import type { Placement, SignResult, SignStage } from '../lib/pdf/sign';
import type { WorkerReply } from './useWorkerJob';

/** The PDF, the signature and where it goes. */
export interface SignWorkerRequest {
  file: File;
  /** The signature as a transparent PNG. */
  signature: Blob;
  /** Signature height divided by width. */
  aspect: number;
  place: Placement;
  /** Pages to sign, 0-based. */
  pages: number[];
}

/** The signed copy, ready to download. */
export type SignDone = SignResult;

/** Progress, the signed copy or an error, as the worker sends them. */
export type SignReply = WorkerReply<SignStage, SignDone>;
