import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { markedPages, type RedactBox } from '../../lib/pdf/redact-boxes';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useRedactJob } from '../../workers/useRedactJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { type WaitStep } from '../wait/progress';
import { MarkerScene } from '../wait/scenes/MarkerScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { RedactPanel } from './RedactPanel';

const STEPS: readonly WaitStep[] = [
  { id: 'reading', label: 'Opening your PDF' },
  { id: 'working', label: 'Blacking out the pages' },
  { id: 'packing', label: 'Clearing what was underneath' },
];

interface Draft {
  file?: File;
  boxes: RedactBox[];
  past: RedactBox[][];
}
const EMPTY: Draft = { boxes: [], past: [] };
const MAX_UNDO = 50;

/** Redact PDF: black boxes that delete what they cover. */
export function RedactTool({ tool }: { tool: ToolInfo }) {
  const queue = useFileQueue(tool.id);
  const file = queue.items[0]?.file;
  const { job: work, clock, start, reset } = useRedactJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, STEPS);
  const job = story.job;
  const still = useStillMotion();
  const [thumb] = useThumbnails(job.status === 'running' && file ? [file] : [], 1);

  // Boxes belong to one file.
  const [held, setHeld] = useState<Draft>(EMPTY);
  const draft = held.file === file ? held : EMPTY;

  const run = () => {
    if (file && draft.boxes.length > 0) void start(file, draft.boxes);
  };
  const startOver = () => {
    reset();
    queue.clear();
    setHeld(EMPTY);
  };

  const swap = still
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 18, scale: 0.98 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -10, scale: 0.98 },
      };
  const transition = { duration: 0.22 };

  const top = useRef<HTMLDivElement>(null);
  const busy = job.status !== 'idle';
  useEffect(() => {
    const el = top.current;
    if (!busy || !el || el.getBoundingClientRect().top >= 0) return;
    el.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }, [busy, still]);

  const count = markedPages(draft.boxes).length;

  return (
    <div ref={top} className="scroll-mt-24">
      <AnimatePresence mode="wait" initial={false}>
        {job.status === 'idle' ? (
          <motion.div key="files" {...swap} transition={transition}>
            <ToolWorkbench
              tool={tool}
              queue={queue}
              footer={
                file ? (
                  <RedactPanel
                    key={`${file.name}|${file.size}|${file.lastModified}`}
                    file={file}
                    accent={tool.accent}
                    boxes={draft.boxes}
                    onBoxesChange={(boxes) =>
                      setHeld({
                        file,
                        boxes,
                        past: [...draft.past, draft.boxes].slice(-MAX_UNDO),
                      })
                    }
                    canUndo={draft.past.length > 0}
                    onUndo={() =>
                      setHeld({
                        file,
                        boxes: draft.past[draft.past.length - 1] ?? [],
                        past: draft.past.slice(0, -1),
                      })
                    }
                    onSave={run}
                  />
                ) : null
              }
            />
          </motion.div>
        ) : (
          <motion.div
            key={job.status}
            {...swap}
            transition={transition}
            className="mt-12 max-w-xl sm:mt-16"
          >
            {job.status === 'running' ? (
              <WaitStage
                title={count === 1 ? 'Blacking out 1 page' : `Blacking out ${count} pages`}
                steps={STEPS}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={<MarkerScene accent={tool.accent} progress={story.progress} thumb={thumb} />}
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title="Your redacted PDF is ready"
                fileName={job.name}
                blob={job.blob}
                details={`${job.boxes === 1 ? '1 box' : `${job.boxes} boxes`} on ${
                  job.pages.length === 1 ? '1 page' : `${job.pages.length} pages`
                }. What was underneath is deleted, not just hidden. ${formatBytes(job.blob.size)}.`}
                extra={
                  <p className="text-sm text-muted">
                    Open the copy and look over every page before you share it. The file name is
                    still yours to check.
                  </p>
                }
                downloadLabel="Download PDF"
                actions={[
                  { label: 'Redact another PDF', onClick: startOver },
                  { label: 'Change the boxes', onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title="Your PDF was not redacted"
                message={job.message}
                fileName={job.fileName}
                onRetry={run}
                onBack={reset}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
