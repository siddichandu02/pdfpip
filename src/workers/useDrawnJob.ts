/*
 * A worker job with a drawing step first, for tools that need pdf.js or a
 * canvas on the page (PDF to images, text recognition and the like): the
 * page draws what it needs, reporting progress as "reading", then hands the
 * pictures to the worker for the rest. Built on useWorkerJob.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { LockedPdfError, type DrawProgress } from '../components/pdf-images/drawPages';
import { LangPackError } from '../lib/ocr/langData';
import { hasNewerVersion } from './appVersion';
import { unexpectedMessage } from './fail';
import {
  UPDATED_MESSAGE,
  useWorkerJob,
  type JobClock,
  type WorkerFactory,
  type WorkerJob,
} from './useWorkerJob';

/** A failed pdf.js load after a deploy means the tab is out of date. */
async function failMessage(err: unknown, failed: string) {
  if (err instanceof LockedPdfError) return { message: err.message };
  if (err instanceof LangPackError) {
    if (await hasNewerVersion()) return { message: UPDATED_MESSAGE, reason: 'updated' as const };
    return { message: err.message };
  }
  if (err instanceof TypeError && /dynamically imported module|import/i.test(err.message)) {
    if (await hasNewerVersion()) return { message: UPDATED_MESSAGE, reason: 'updated' as const };
  }
  return { message: unexpectedMessage(err, failed) };
}

/** Draws on the page, then says what the worker needs. `stale` turns true after a reset. */
export type DrawPart<Q> = (
  onProgress: (p: DrawProgress) => void,
  stale: () => boolean,
) => Promise<{ request: Q; transfer: Transferable[] }>;

type Stage = 'reading' | 'working' | 'packing';

interface Options<D extends object, R extends object> {
  createWorker: WorkerFactory;
  warm: boolean;
  finish: (done: D) => R;
  crashMessage: string;
  /** Shown when drawing fails for no known reason. */
  drawMessage: string;
  /** The stage the worker starts in, when it does more than pack. */
  workerStage?: Stage;
}

/**
 * A job in two parts. Pages are drawn on the page with pdf.js (it needs a real
 * canvas and parses the PDF in its own worker), which shows as "reading" and
 * "working"; then our worker takes over for "packing" (or the stage it is given).
 */
export function useDrawnJob<Q extends object, D extends object, R extends object>({
  createWorker,
  warm,
  finish,
  crashMessage,
  drawMessage,
  workerStage = 'packing',
}: Options<D, R>) {
  const { job, clock, start, reset } = useWorkerJob<Q, Stage, D, R>({
    createWorker,
    warm,
    firstStage: workerStage,
    finish,
    crashMessage,
  });

  const [drawing, setDrawing] = useState<(DrawProgress & { startedAt: number }) | null>(null);
  const [failed, setFailed] = useState<Extract<WorkerJob<Stage, R>, { status: 'error' }> | null>(
    null,
  );
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const run = useRef(0);
  useEffect(
    () => () => {
      run.current += 1;
    },
    [],
  );

  const go = useCallback(
    async (file: File, draw: DrawPart<Q>) => {
      const mine = ++run.current;
      const stale = () => run.current !== mine;
      const t0 = performance.now();
      reset();
      setFailed(null);
      setStartedAt(t0);
      setDrawing({ stage: 'reading', progress: 0, startedAt: t0 });
      let drawn;
      try {
        drawn = await draw((p) => {
          if (!stale()) setDrawing({ ...p, startedAt: t0 });
        }, stale);
      } catch (err) {
        if (stale()) return;
        const fail = await failMessage(err, drawMessage);
        if (stale()) return;
        setDrawing(null);
        setFailed({ status: 'error', fileName: file.name, ...fail });
        return;
      }
      if (stale()) return;
      setDrawing(null);
      start(drawn.request, drawn.transfer);
    },
    [drawMessage, reset, start],
  );

  const resetAll = useCallback(() => {
    run.current += 1;
    setDrawing(null);
    setFailed(null);
    setStartedAt(null);
    reset();
  }, [reset]);

  let view: WorkerJob<Stage, R> = job;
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

  return { job: view, clock: viewClock, page: drawing?.page, start: go, reset: resetAll };
}
