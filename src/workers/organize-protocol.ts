/*
 * Messages between the Organize PDF tool and its worker
 * (organize.worker.ts). The page sends the PDFs plus the new page order
 * (which page of which file goes where, any blank pages, and how far each
 * turns); the worker answers with progress through the real stages and then
 * the new PDF, or a plain error. Types only, so the page and the worker
 * agree on the shape without importing each other's code.
 */
import type { OrganizeResult, OrganizeSlot, OrganizeStage } from '../lib/pdf/organize';
import type { WorkerReply } from './useWorkerJob';

/** The source PDFs and the pages to build, in their new order. */
export interface OrganizeWorkerRequest {
  files: File[];
  slots: OrganizeSlot[];
}

/** The reordered PDF, ready to download. */
export type OrganizeDone = OrganizeResult;

/** Progress, the reordered PDF or an error, as the worker sends them. */
export type OrganizeReply = WorkerReply<OrganizeStage, OrganizeDone>;
