import { useCallback } from 'react';
import { drawRedacted } from '../components/redact/drawRedacted';
import type { RedactStage } from '../lib/pdf/redact';
import type { RedactBox } from '../lib/pdf/redact-boxes';
import type { RedactDone, RedactWorkerRequest } from './redact-protocol';
import { useDrawnJob } from './useDrawnJob';
import type { WorkerFactory, WorkerJob } from './useWorkerJob';

/** The redacted PDF, the pages that had boxes and how many boxes were burned in. */
export interface RedactOutput {
  blob: Blob;
  name: string;
  pages: number[];
  boxes: number;
}

/** The Redact job as the page sees it: idle, running, done with its file, or failed. */
export type RedactJob = WorkerJob<RedactStage, RedactOutput>;

const defaultFactory: WorkerFactory = () =>
  new Worker(new URL('./redact.worker.ts', import.meta.url), { type: 'module', name: 'redact' });

const finish = ({ bytes, name, pages, boxes }: RedactDone): RedactOutput => ({
  blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
  name,
  pages,
  boxes,
});

/** How covered pages are drawn with their boxes; tests pass a stand-in. */
export type DrawRedacted = typeof drawRedacted;

/** Redact a PDF: covered pages drawn with their boxes on the page, then swapped in by a worker. */
export function useRedactJob(
  createWorker: WorkerFactory = defaultFactory,
  warm = false,
  draw: DrawRedacted = drawRedacted,
) {
  const { start, ...rest } = useDrawnJob<RedactWorkerRequest, RedactDone, RedactOutput>({
    createWorker,
    warm,
    finish,
    crashMessage: 'Something went wrong while redacting your PDF. Try again.',
    drawMessage: 'Something went wrong while blacking out your pages. Try again.',
  });
  const go = useCallback(
    (file: File, boxes: readonly RedactBox[]) =>
      start(file, async (onProgress, stale) => {
        const pictures = await draw(file, boxes, onProgress, stale);
        return {
          request: { file, pictures, boxes: boxes.length },
          transfer: pictures.map((p) => p.bytes.buffer as ArrayBuffer),
        };
      }),
    [draw, start],
  );
  return { ...rest, start: go };
}
