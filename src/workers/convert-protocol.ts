/*
 * Messages between the Convert image tool and its worker
 * (convert.worker.ts). The page sends the decoded photos plus the target
 * format and quality; the worker answers with progress through the real
 * stages and then one picture or a ZIP, or a plain error. Types only, so the
 * page and the worker agree on the shape without importing each other's
 * code.
 */
import type { ConvertResult, ConvertSettings, ConvertStage } from '../lib/image/convert';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

export type ConvertWorkerRequest = PreparedRequest<ConvertSettings>;

export type ConvertDone = ConvertResult;

export type ConvertReply = WorkerReply<ConvertStage, ConvertDone>;
