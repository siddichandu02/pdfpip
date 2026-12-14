import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { hasHeic, prefetchHeic } from '../../lib/image/heic';
import { firstLanguages } from '../../lib/ocr/languages';
import { turnRight, type Turn } from '../../lib/ocr/preparePhoto';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useOcrJob } from '../../workers/useOcrJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { ErrorCard } from '../result/ErrorCard';
import { type WaitStep } from '../wait/progress';
import { LensScene } from '../wait/scenes/LensScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { OcrPanel } from './OcrPanel';
import { ReadingDesk } from './ReadingDesk';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

/** Image to text: photos in, words out, all read on this device. */
export function ImageTextTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`ocr.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const files = queue.items.map((i) => i.file);
  const some = files.length > 0;
  const { job: work, clock, start, reset, pictures, unopened } = useOcrJob(undefined, some);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const [thumb] = useThumbnails(job.status === 'running' ? files : [], 1);
  const [turns, setTurns] = useState<Record<string, Turn>>({});
  const [langs, setLangs] = useState(() => firstLanguages(navigator.languages ?? []));
  const anyHeic = hasHeic(files);

  useEffect(() => {
    if (anyHeic) prefetchHeic();
  }, [anyHeic]);

  const run = () => {
    if (!some) return;
    void start(
      queue.items.map((i) => ({ file: i.file, turn: turns[i.id] ?? 0 })),
      langs,
    );
  };
  const startOver = () => {
    reset();
    queue.clear();
    setTurns({});
  };

  const swap = still
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 18, scale: 0.98 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -10, scale: 0.98 },
      };

  const top = useRef<HTMLDivElement>(null);
  const busy = job.status !== 'idle';
  useEffect(() => {
    const el = top.current;
    if (!busy || !el || el.getBoundingClientRect().top >= 0) return;
    el.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }, [busy, still]);

  const many = files.length > 1;

  return (
    <div ref={top} className="scroll-mt-24">
      <AnimatePresence mode="wait" initial={false}>
        {job.status === 'idle' ? (
          <motion.div key="files" {...swap} transition={{ duration: 0.22 }}>
            <ToolWorkbench
              tool={tool}
              queue={queue}
              footer={
                some ? (
                  <OcrPanel
                    items={queue.items}
                    accent={tool.accent}
                    turns={turns}
                    onTurn={(id) =>
                      setTurns((held) => ({ ...held, [id]: turnRight(held[id] ?? 0) }))
                    }
                    langs={langs}
                    onLangsChange={setLangs}
                    onRead={run}
                  />
                ) : null
              }
            />
          </motion.div>
        ) : (
          <motion.div
            key={job.status}
            {...swap}
            transition={{ duration: 0.22 }}
            className={`mt-12 sm:mt-16 ${job.status === 'done' ? '' : 'max-w-xl'}`}
          >
            {job.status === 'running' ? (
              <WaitStage
                title={
                  many
                    ? t('ocr.titleMany', { photos: tn('ocr.photos', files.length) })
                    : t('ocr.titleOne', { name: files[0]?.name ?? t('ocr.yourPhoto') })
                }
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={<LensScene accent={tool.accent} progress={story.progress} thumb={thumb} />}
              />
            ) : job.status === 'done' ? (
              <ReadingDesk
                accent={tool.accent}
                pages={job.pages}
                pictures={pictures}
                skipped={[...unopened, ...job.unreadable]}
                langs={langs}
                onBack={reset}
                onStartOver={startOver}
              />
            ) : (
              <ErrorCard
                title={many ? t('ocr.failedMany') : t('ocr.failedOne')}
                message={job.message}
                fileName={job.fileName}
                reason={job.reason}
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
