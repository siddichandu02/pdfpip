import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import type { FoundImage } from '../../lib/pdf/picture-names';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { usePictureScan, usePicturesJob } from '../../workers/usePicturesJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { ZipContents } from '../result/ZipContents';
import { type WaitStep } from '../wait/progress';
import { FishingScene } from '../wait/scenes/FishingScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { ExtractPanel } from './ExtractPanel';
import { usePreviewUrls } from './usePreviewUrls';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

/** Extract images: every picture inside a PDF, at the quality it was stored. */
export function ExtractTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`extract.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const file = queue.items[0]?.file;
  const { scan, rescan } = usePictureScan(file);
  const { job: work, clock, start, reset } = usePicturesJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const [thumb] = useThumbnails(job.status === 'running' && file ? [file] : [], 1);
  const found = scan.status === 'done' ? scan.images : undefined;
  const urls = usePreviewUrls(found);

  const [left, setLeft] = useState<Set<string>>(() => new Set());
  const [hideTiny, setHideTiny] = useState(true);
  const [last, setLast] = useState<FoundImage[]>([]);
  const [heldFile, setHeldFile] = useState(file);
  if (heldFile !== file) {
    setHeldFile(file);
    setLeft(new Set());
  }

  const run = (images: FoundImage[]) => {
    if (!file || images.length === 0) return;
    setLast(images);
    void start(
      file,
      images.map((i) => i.key),
    );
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

  const storyPictures = last
    .map((i) => urls.get(i.key))
    .filter((u): u is string => !!u)
    .slice(0, 8);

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
                  <ExtractPanel
                    file={file}
                    accent={tool.accent}
                    scan={scan}
                    urls={urls}
                    onRescan={rescan}
                    onClear={queue.clear}
                    left={left}
                    onLeftChange={setLeft}
                    hideTiny={hideTiny}
                    onHideTinyChange={setHideTiny}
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
                title={tn('extract.title', last.length)}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <FishingScene
                    accent={tool.accent}
                    progress={story.progress}
                    thumb={thumb}
                    pictures={storyPictures}
                    count={Math.min(8, last.length)}
                  />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={t(job.files.length > 1 ? 'extract.readyMany' : 'extract.readyOne')}
                fileName={job.name}
                blob={job.blob}
                details={
                  job.files.length > 1
                    ? t('extract.doneMany', {
                        pictures: tn('extract.pictures', job.files.length),
                        size: formatBytes(job.blob.size),
                      })
                    : t('extract.doneOne', {
                        width: String(job.files[0]?.width ?? 0),
                        height: String(job.files[0]?.height ?? 0),
                        size: formatBytes(job.blob.size),
                      })
                }
                extra={
                  job.files.length > 1 ? (
                    <ZipContents
                      blob={job.blob}
                      accent={tool.accent}
                      items={job.files.map((f) => ({
                        name: f.name,
                        detail: `${f.width} × ${f.height}, ${formatBytes(f.size)}`,
                      }))}
                    />
                  ) : null
                }
                downloadLabel={t(job.files.length > 1 ? 'extract.downloadZip' : 'extract.download')}
                actions={[
                  { label: t('extract.again'), onClick: startOver },
                  { label: t('extract.change'), onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title={t('extract.failed')}
                message={job.message}
                fileName={job.fileName}
                onRetry={() => run(last)}
                onBack={reset}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
