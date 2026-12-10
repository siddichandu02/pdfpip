/*
 * Messages between the Merge PDF tool and its worker (merge.worker.ts). The
 * page sends the PDFs in order; the worker answers with progress through the
 * real stages and then the merged PDF and its page count, or an error naming
 * the file that failed, or a plain error. Types only, so the page and the
 * worker agree on the shape without importing each other's code.
 */
import type { MergeStage } from '../lib/pdf/merge';

/** The PDFs to join, in the order they go. */
export interface MergeRequest {
  files: File[];
}

/** Progress, the joined PDF and its page count, or an error naming the file that failed. */
export type MergeReply =
  | { type: 'progress'; stage: MergeStage; progress: number }
  | { type: 'done'; bytes: Uint8Array; pages: number }
  | { type: 'error'; message: string; fileName?: string };
