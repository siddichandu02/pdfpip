import { useCallback, useState } from 'react';
import type { OcrPicture, OcrResult } from '../lib/ocr/engine';
import { loadLang } from '../lib/ocr/langData';
import { preparePhoto, type Turn } from '../lib/ocr/preparePhoto';
import type { OcrDone, OcrWorkerRequest } from './ocr-protocol';
import { useDrawnJob } from './useDrawnJob';
import type { WorkerFactory, WorkerJob } from './useWorkerJob';

/** The Image to text job as the page sees it: idle, running, done with its file, or failed. */
export type OcrJob = WorkerJob<'reading' | 'working' | 'packing', OcrResult>;

/** A photo to read, with the turn the user gave it. */
export interface OcrPhoto {
  file: File;
  turn: Turn;
}

const defaultFactory: WorkerFactory = () =>
  new Worker(new URL('./ocr.worker.ts', import.meta.url), { type: 'module', name: 'ocr' });

const finish = ({ pages, unreadable }: OcrDone): OcrResult => ({ pages, unreadable });

/** Share of the first step spent getting the language packs; the rest is opening photos. */
const PACK_SHARE = 0.6;

/** Image to text: language packs and photos are made ready on the page, then read in a worker. */
export function useOcrJob(
  createWorker: WorkerFactory = defaultFactory,
  warm = false,
  prepare: typeof preparePhoto = preparePhoto,
  getPack: typeof loadLang = loadLang,
) {
  const { start, reset, job, clock } = useDrawnJob<OcrWorkerRequest, OcrDone, OcrResult>({
    createWorker,
    warm,
    workerStage: 'working',
    finish,
    crashMessage: 'Something went wrong while reading your photos. Try again.',
    drawMessage:
      'This photo could not be opened. It may be damaged, or in a format this browser does not know.',
  });
  /** The photos exactly as they were read, so the words can be shown where they are. */
  const [pictures, setPictures] = useState<OcrPicture[]>([]);
  const [unopened, setUnopened] = useState<string[]>([]);

  const go = useCallback(
    async (photos: readonly OcrPhoto[], langs: readonly string[]) => {
      const first = photos[0];
      if (!first) return;
      setPictures([]);
      setUnopened([]);
      await start(first.file, async (onProgress, stale) => {
        const shares = langs.map(() => 0);
        const packs = await Promise.all(
          langs.map((code, i) =>
            getPack(code, (share) => {
              shares[i] = share;
              const sum = shares.reduce((s, v) => s + v, 0);
              onProgress({ stage: 'reading', progress: (sum / langs.length) * PACK_SHARE });
            }),
          ),
        );
        const ready: OcrPicture[] = [];
        const failed: string[] = [];
        let lastError: unknown;
        for (const [i, photo] of photos.entries()) {
          if (stale()) break;
          try {
            ready.push(await prepare(photo.file, photo.turn));
          } catch (err) {
            lastError = err;
            failed.push(photo.file.name);
          }
          onProgress({
            stage: 'reading',
            progress: PACK_SHARE + ((i + 1) / photos.length) * (1 - PACK_SHARE),
          });
        }
        if (ready.length === 0) throw lastError ?? new Error('no photos');
        if (!stale()) {
          setPictures(ready);
          setUnopened(failed);
        }
        // The packs are copied over, not moved, so they are still here for the next run.
        return { request: { pictures: ready, packs }, transfer: [] };
      });
    },
    [start, prepare, getPack],
  );

  return { job, clock, reset, start: go, pictures, unopened };
}
