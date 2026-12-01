import { useCallback, useEffect, useRef, useState } from 'react';
import type { ShotStage } from '../lib/pdf/pack-images';
import { pageImagesZipName, type PageImageOptions } from '../lib/pdf/page-images';
import { drawPages, LockedPdfError, type DrawProgress } from '../components/pdf-images/drawPages';
import { hasNewerVersion } from './appVersion';
import { unexpectedMessage } from './fail';
import type { ShotsDone, ShotsWorkerRequest } from './shots-protocol';
import {
  UPDATED_MESSAGE,
  useWorkerJob,
  type JobClock,
  type WorkerFactory,
  type WorkerJob,
} from './useWorkerJob';

export interface ShotsOutput {
  blob: Blob;
  name: string;
  files: ShotsDone['files'];
}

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

const FAILED = 'Something went wrong while turning your pages into pictures. Try again.';

/** A failed pdf.js load after a deploy means the tab is out of date. */
async function failMessage(err: unknown) {
  if (err instanceof LockedPdfError) return { message: err.message };
  if (err instanceof TypeError && /dynamically imported module|import/i.test(err.message)) {
    if (await hasNewerVersion()) return { message: UPDATED_MESSAGE, reason: 'updated' as const };
  }
  return { message: unexpectedMessage(err, FAILED) };
}

export type DrawPages = typeof drawPages;

/**
 * PDF to images in two parts. The pages are drawn on the page with pdf.js
 * (it needs a real canvas and parses the PDF in its own worker), which shows
 * as "reading" and "working"; then a worker packs the pictures, as one file
 * or a ZIP, for "packing".
 */
export function usePageImagesJob(
  createWorker: WorkerFactory = defaultFactory,
  warm = false,
  draw: DrawPages = drawPages,
) {
  const { job, clock, start, reset } = useWorkerJob<
    ShotsWorkerRequest,
    ShotStage,
    ShotsDone,
    ShotsOutput
  >({
    createWorker,
    warm,
    firstStage: 'packing',
    finish,
    crashMessage: 'Something went wrong while packing your pictures. Try again.',
  });

  const [drawing, setDrawing] = useState<(DrawProgress & { startedAt: number }) | null>(null);
  const [failed, setFailed] = useState<Extract<PageImagesJob, { status: 'error' }> | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const run = useRef(0);
  useEffect(
    () => () => {
      run.current += 1;
    },
    [],
  );

  const go = useCallback(
    async (file: File, pages: readonly number[], options: PageImageOptions) => {
      const mine = ++run.current;
      const stale = () => run.current !== mine;
      const t0 = performance.now();
      reset();
      setFailed(null);
      setStartedAt(t0);
      setDrawing({ stage: 'reading', progress: 0, startedAt: t0 });
      let shots;
      try {
        shots = await draw(
          file,
          pages,
          options,
          (p) => {
            if (!stale()) setDrawing({ ...p, startedAt: t0 });
          },
          stale,
        );
      } catch (err) {
        if (stale()) return;
        const fail = await failMessage(err);
        if (stale()) return;
        setDrawing(null);
        setFailed({ status: 'error', fileName: file.name, ...fail });
        return;
      }
      if (stale()) return;
      setDrawing(null);
      start(
        { shots, zipName: pageImagesZipName(file.name) },
        shots.map((s) => s.bytes.buffer),
      );
    },
    [draw, reset, start],
  );

  const resetAll = useCallback(() => {
    run.current += 1;
    setDrawing(null);
    setFailed(null);
    setStartedAt(null);
    reset();
  }, [reset]);

  let view: PageImagesJob = job;
  let viewClock: JobClock | null = clock;
  if (failed) {
    view = failed;
    viewClock = null;
  } else if (drawing) {
    view = { status: 'running', stage: drawing.stage, progress: drawing.progress };
    viewClock = { startedAt: drawing.startedAt, doneAt: null };
  } else if (clock && startedAt !== null && startedAt < clock.startedAt) {
    viewClock = { ...clock, startedAt };
  }
  const page = drawing?.page;

  return { job: view, clock: viewClock, page, start: go, reset: resetAll };
}
