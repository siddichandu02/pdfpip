import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { isHeic } from '../../lib/image/convert-names';
import {
  GIF_SIZES,
  gifName,
  gifSize,
  MAX_FRAMES,
  secondsText,
  type GifLook,
} from '../../lib/image/gif';
import { prefetchHeic } from '../../lib/image/heic';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useGifJob } from '../../workers/useGifJob';
import { usePhotos } from '../collage/usePhotos';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { useObjectUrl } from '../result/useObjectUrl';
import { type WaitStep } from '../wait/progress';
import { FlipbookScene } from '../wait/scenes/FlipbookScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { GifPanel } from './GifPanel';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

const FIRST_LOOK: GifLook = {
  delay: 300,
  loop: 'forever',
  bounce: false,
  holdLast: false,
  size: 'medium',
  fit: 'fit',
  ground: '#ffffff',
  smooth: true,
};

/** Small copies are plenty for a 480 pixel preview, and keep 60 photos light. */
const PREVIEW_COPY = 480;

/** Images to GIF: photos become the frames of one animated GIF, drawn in a worker. */
export function GifTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`gif.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const { items } = queue;
  const { job: work, clock, start, reset } = useGifJob(undefined, items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const opened = usePhotos(items, MAX_FRAMES, PREVIEW_COPY);
  // Same photos, same array: the preview only redraws when something changed.
  const stamp = opened.photos.map((p) => `${p.id}:${p.canvas ? 1 : 0}`).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const photos = useMemo(() => opened.photos, [stamp]);
  const thumbs = useThumbnails(job.status === 'running' ? photos.map((p) => p.file) : [], 6);
  const [look, setLook] = useState(FIRST_LOOK);

  const anyHeic = items.some((i) => isHeic(i.file));
  useEffect(() => {
    if (anyHeic) prefetchHeic();
  }, [anyHeic]);

  const first = photos[0]?.canvas;
  const pixels = gifSize(first ? first.width / first.height : 1, GIF_SIZES[look.size]);
  const effective: GifLook = { ...look, bounce: look.bounce && photos.length > 2 };

  const run = () =>
    void start(
      photos.map((p) => p.file),
      { look: effective, ...pixels, name: gifName(photos[0]?.file.name, new Date()) },
    );
  const startOver = () => {
    reset();
    queue.clear();
  };

  const move = still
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

  return (
    <div ref={top} className="scroll-mt-24">
      <AnimatePresence mode="wait" initial={false}>
        {job.status === 'idle' ? (
          <motion.div key="files" {...move} transition={{ duration: 0.22 }}>
            <ToolWorkbench
              tool={tool}
              queue={queue}
              footer={
                photos.length ? (
                  <GifPanel
                    photos={photos}
                    ready={opened.ready}
                    failed={opened.failed}
                    waiting={opened.waiting}
                    look={effective}
                    pixels={pixels}
                    max={MAX_FRAMES}
                    accent={tool.accent}
                    onLook={(patch) => setLook((l) => ({ ...l, ...patch }))}
                    onSave={run}
                  />
                ) : opened.failed.length ? (
                  <p role="alert" className="font-semibold">
                    {t('gif.noneOpened')}
                  </p>
                ) : null
              }
            />
          </motion.div>
        ) : (
          <motion.div
            key={job.status}
            {...move}
            transition={{ duration: 0.22 }}
            className="mt-12 max-w-xl sm:mt-16"
          >
            {job.status === 'running' ? (
              <WaitStage
                title={tn('gif.title', photos.length)}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <FlipbookScene
                    accent={tool.accent}
                    progress={story.progress}
                    photos={thumbs}
                    pages={photos.length}
                  />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={t('gif.ready')}
                fileName={job.name}
                blob={job.blob}
                details={t('gif.details', {
                  frames: tn('gif.frames', job.frames),
                  pass: secondsText(job.duration, locale),
                  w: job.width,
                  h: job.height,
                  size: formatBytes(job.blob.size),
                })}
                extra={<Result blob={job.blob} width={job.width} height={job.height} />}
                downloadLabel={t('gif.download')}
                actions={[
                  { label: t('gif.change'), onClick: reset },
                  { label: t('gif.again'), onClick: startOver },
                ]}
              />
            ) : (
              <ErrorCard
                title={t('gif.failed')}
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

/**
 * The finished GIF, playing. With reduced motion only its first frame is shown,
 * since a browser plays an <img> GIF with no way to pause it.
 */
function Result({ blob, width, height }: { blob: Blob; width: number; height: number }) {
  const { t } = useI18n();
  const url = useObjectUrl(blob);
  const still = useStillMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!still || !url) return;
    const img = new Image();
    img.onload = () => canvas.current?.getContext('2d')?.drawImage(img, 0, 0, width, height);
    img.src = url;
  }, [still, url, width, height]);
  const cls = 'mx-auto mt-6 block h-auto max-h-80 w-auto max-w-full rounded-lg shadow-soft';
  if (!url) return null;
  return still ? (
    <canvas
      ref={canvas}
      width={width}
      height={height}
      role="img"
      aria-label={t('gif.firstFrame')}
      className={cls}
    />
  ) : (
    <img src={url} alt={t('gif.finished')} width={width} height={height} className={cls} />
  );
}
