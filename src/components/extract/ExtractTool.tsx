import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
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

const picturesWord = (n: number) => (n === 1 ? '1 picture' : `${n} pictures`);

const STEPS: readonly WaitStep[] = [
  { id: 'reading', label: 'Opening your PDF' },
  { id: 'working', label: 'Fishing out the pictures' },
  { id: 'packing', label: 'Packing them up' },
];

/** Extract images: every picture inside a PDF, at the quality it was stored. */
export function ExtractTool({ tool }: { tool: ToolInfo }) {
  const queue = useFileQueue(tool.id);
  const file = queue.items[0]?.file;
  const { scan, rescan } = usePictureScan(file);
  const { job: work, clock, start, reset } = usePicturesJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, STEPS);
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
                title={
                  last.length === 1
                    ? 'Fishing out a picture'
                    : `Fishing out ${picturesWord(last.length)}`
                }
                steps={STEPS}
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
                title={job.files.length > 1 ? 'Your pictures are out' : 'Your picture is out'}
                fileName={job.name}
                blob={job.blob}
                details={
                  job.files.length > 1
                    ? `${picturesWord(job.files.length)} in one zip, ${formatBytes(job.blob.size)}.`
                    : `${job.files[0]?.width ?? 0} × ${job.files[0]?.height ?? 0} pixels, ${formatBytes(job.blob.size)}.`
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
                downloadLabel={job.files.length > 1 ? 'Download zip' : 'Download picture'}
                actions={[
                  { label: 'Open another PDF', onClick: startOver },
                  { label: 'Pick other pictures', onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title="Your pictures were not saved"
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
