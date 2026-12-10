import { useCallback } from 'react';
import type { ShotStage } from '../lib/pdf/pack-images';
import { pageImagesZipName, type PageImageOptions } from '../lib/pdf/page-images';
import { drawPages } from '../components/pdf-images/drawPages';
import type { ShotsDone, ShotsWorkerRequest } from './shots-protocol';
import { useDrawnJob } from './useDrawnJob';
import type { WorkerFactory, WorkerJob } from './useWorkerJob';

/** The pictures of the pages: one file or a ZIP, and the files inside it. */
export interface ShotsOutput {
  blob: Blob;
  name: string;
  files: ShotsDone['files'];
}

/** The PDF to images job as the page sees it: idle, running, done with its file, or failed. */
export type PageImagesJob = WorkerJob<ShotStage, ShotsOutput>;

const defaultFactory: WorkerFactory = () =>
  new Worker(new URL('./shots.worker.ts', import.meta.url), {
    type: 'module',
    name: 'shots',
  });

const finish = ({ bytes, name, mime, files }: ShotsDone): ShotsOutput => ({
  blob: new Blob([bytes as BlobPart], { type: mime }),
  name,
  files,
});

/** How pages are drawn on the page; tests pass a stand-in. */
export type DrawPages = typeof drawPages;

/** PDF to images: pages drawn on the page, then packed in a worker as one file or a ZIP. */
export function usePageImagesJob(
  createWorker: WorkerFactory = defaultFactory,
  warm = false,
  draw: DrawPages = drawPages,
) {
  const { start, ...rest } = useDrawnJob<ShotsWorkerRequest, ShotsDone, ShotsOutput>({
    createWorker,
    warm,
    finish,
    crashMessage: 'Something went wrong while packing your pictures. Try again.',
    drawMessage: 'Something went wrong while turning your pages into pictures. Try again.',
  });
  const go = useCallback(
    (file: File, pages: readonly number[], options: PageImageOptions) =>
      start(file, async (onProgress, stale) => {
        const shots = await draw(file, pages, options, onProgress, stale);
        return {
          request: { shots, zipName: pageImagesZipName(file.name) },
          transfer: shots.map((s) => s.bytes.buffer as ArrayBuffer),
        };
      }),
    [draw, start],
  );
  return { ...rest, start: go };
}
