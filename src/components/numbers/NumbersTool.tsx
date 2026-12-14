import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import {
  DEFAULT_NUMBER_OPTIONS,
  stampWords,
  type NumberOptions,
} from '../../lib/pdf/number-format';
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

const STEP_IDS = ['reading', 'working', 'packing'] as const;

/** Pages Pip stamps in the story; the real labels for the first few. */
const SCENE_PAGES = 5;

/** Add page numbers: pick a corner, style and start, see it live, save in a worker. */
export function NumbersTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`numbers.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const { job: work, clock, start, reset } = useNumbersJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const file = queue.items[0]?.file;
  const [thumb] = useThumbnails(job.status === 'running' && file ? [file] : [], 1);
  // Options are a preference, so they stay when the file changes.
  const [picked, setOptions] = useState<NumberOptions>(DEFAULT_NUMBER_OPTIONS);
  // "Page 3 of 9" is stamped in the language of the page.
  const options = useMemo(() => ({ ...picked, words: stampWords(locale) }), [picked, locale]);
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
                title={t('numbers.title')}
                steps={steps}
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
                title={t('numbers.ready')}
                fileName={job.name}
                blob={job.blob}
                details={t(job.numbered === 1 ? 'numbers.doneOne' : 'numbers.doneRange', {
                  pages: tn('numbers.pages', job.pages),
                  first: job.first,
                  last: job.last,
                  size: formatBytes(job.blob.size),
                })}
                downloadLabel={t('numbers.download')}
                actions={[
                  { label: t('numbers.again'), onClick: startOver },
                  { label: t('numbers.change'), onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title={t('numbers.failed')}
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
