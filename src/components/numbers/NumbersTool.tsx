import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_NUMBER_OPTIONS, type NumberOptions } from '../../lib/pdf/number-format';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useNumbersJob } from '../../workers/useNumbersJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { type WaitStep } from '../wait/progress';
import { StampScene } from '../wait/scenes/StampScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { NumbersPanel } from './NumbersPanel';

const pagesWord = (n: number) => (n === 1 ? '1 page' : `${n} pages`);

const STEPS: readonly WaitStep[] = [
  { id: 'reading', label: 'Reading your PDF' },
  { id: 'working', label: 'Stamping the numbers' },
  { id: 'packing', label: 'Saving the new file' },
];

/** Pages Pip stamps in the story; the real labels for the first few. */
const SCENE_PAGES = 5;

/** Add page numbers: pick a corner, style and start, see it live, save in a worker. */
export function NumbersTool({ tool }: { tool: ToolInfo }) {
  const queue = useFileQueue(tool.id);
  const { job: work, clock, start, reset } = useNumbersJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, STEPS);
  const job = story.job;
  const still = useStillMotion();
  const file = queue.items[0]?.file;
  const [thumb] = useThumbnails(job.status === 'running' && file ? [file] : [], 1);
  // Options are a preference, so they stay when the file changes.
  const [options, setOptions] = useState<NumberOptions>(DEFAULT_NUMBER_OPTIONS);
  const [last, setLast] = useState<{ options: NumberOptions; labels: (string | null)[] }>({
    options: DEFAULT_NUMBER_OPTIONS,
    labels: [],
  });

  const run = (opts: NumberOptions, labels: (string | null)[]) => {
    if (!file) return;
    setLast({ options: opts, labels });
    start({ file, options: opts });
  };
  const startOver = () => {
    reset();
    queue.clear();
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

  const sceneLabels = last.labels.slice(0, SCENE_PAGES);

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
                  <NumbersPanel
                    file={file}
                    accent={tool.accent}
                    options={options}
                    onOptionsChange={setOptions}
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
                title="Numbering your pages"
                steps={STEPS}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <StampScene
                    accent={tool.accent}
                    progress={story.progress}
                    thumb={thumb}
                    pages={Math.max(1, sceneLabels.length)}
                    labels={sceneLabels.length ? sceneLabels : undefined}
                    position={last.options.position}
                  />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title="Your pages are numbered"
                fileName={job.name}
                blob={job.blob}
                details={[
                  pagesWord(job.pages),
                  job.numbered === 1
                    ? `numbered ${job.first}`
                    : `numbered ${job.first} to ${job.last}`,
                  formatBytes(job.blob.size),
                ]
                  .join(', ')
                  .concat('.')}
                downloadLabel="Download PDF"
                actions={[
                  { label: 'Number another PDF', onClick: startOver },
                  { label: 'Change the numbers', onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title="Your pages were not numbered"
                message={job.message}
                fileName={job.fileName}
                onRetry={() => run(last.options, last.labels)}
                onBack={reset}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
