import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { isHeic } from '../../lib/image/convert-names';
import { prefetchHeic } from '../../lib/image/heic';
import {
  collageName,
  collagePixels,
  SHAPES,
  SIZES,
  type CollagePlan,
} from '../../lib/image/collage';
import {
  boardSize,
  layoutsFor,
  moveSeam,
  placeFrames,
  type SizeChanges,
} from '../../lib/image/collage-layout';
import { CENTERED, type CropView } from '../../lib/image/resize-names';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useCollageJob } from '../../workers/useCollageJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { useObjectUrl } from '../result/useObjectUrl';
import { type WaitStep } from '../wait/progress';
import { BoardScene } from '../wait/scenes/BoardScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { gapOf, type CollageLook } from './collageLook';
import { CollagePanel } from './CollagePanel';
import { usePhotos } from './usePhotos';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

const FIRST_LOOK: CollageLook = {
  shape: 'square',
  layout: 'fit',
  gap: 16,
  radius: 0,
  style: 'flat',
  ground: '#ffffff',
  size: 'large',
  type: 'image/jpeg',
};

/** Collage maker: arrange photos on a live board, then draw it full size in a worker. */
export function CollageTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`collage.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const { items, setItems } = queue;
  const { job: work, clock, start, reset } = useCollageJob(undefined, items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const opened = usePhotos(items);
  // Same photos, same array: the board only redraws when something changed.
  const stamp = opened.photos.map((p) => `${p.id}:${p.canvas ? 1 : 0}`).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const photos = useMemo(() => opened.photos, [stamp]);
  const thumbs = useThumbnails(job.status === 'running' ? photos.map((p) => p.file) : [], 6);

  const [look, setLook] = useState(FIRST_LOOK);
  const [views, setViews] = useState<Readonly<Record<string, CropView>>>({});
  const [sizes, setSizes] = useState<Readonly<Record<string, SizeChanges>>>({});

  const anyHeic = items.some((i) => isHeic(i.file));
  useEffect(() => {
    if (anyHeic) prefetchHeic();
  }, [anyHeic]);

  const aspect = SHAPES.find((s) => s.id === look.shape)?.aspect ?? 1;
  const layouts = useMemo(
    () =>
      layoutsFor(
        photos.map((p) => (p.canvas ? p.canvas.width / p.canvas.height : 1)),
        aspect,
      ),
    [photos, aspect],
  );
  const layout = layouts.find((l) => l.id === look.layout) ?? layouts[0];
  // Sizes set by hand belong to this exact cut of the board.
  const key = JSON.stringify(layout?.tree);
  const changes = sizes[key];
  const gap = gapOf(look);
  const { plan, seams } = useMemo(() => {
    const board = boardSize(aspect);
    const placed = placeFrames(layout?.tree ?? 'photo', board, gap, changes);
    const next: CollagePlan = {
      ...board,
      frames: placed.frames,
      views: photos.map((p) => views[p.id] ?? CENTERED),
      radius: look.radius,
      style: look.style,
      ground: look.ground,
    };
    return { plan: next, seams: placed.seams };
  }, [aspect, gap, look.style, look.radius, look.ground, layout, changes, photos, views]);
  const pixels = collagePixels(aspect, SIZES[look.size]);

  const swap = (a: string, b: string) =>
    setItems((prev) => {
      const i = prev.findIndex((x) => x.id === a);
      const j = prev.findIndex((x) => x.id === b);
      const [from, to] = [prev[i], prev[j]];
      if (!from || !to) return prev;
      return prev.map((x, k) => (k === i ? to : k === j ? from : x));
    });
  const shuffle = () =>
    setItems((prev) => {
      // Only the photos on the board change places, and never into the same order.
      const ids = new Set(photos.map((p) => p.id));
      const on = prev.filter((x) => ids.has(x.id));
      const next = [...on];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j] as (typeof next)[0], next[i] as (typeof next)[0]];
      }
      if (next.every((x, i) => x === on[i])) next.push(...next.splice(0, 1));
      return prev.map((x) => (ids.has(x.id) ? (next.shift() ?? x) : x));
    });

  const run = () =>
    void start(
      photos.map((p) => p.file),
      { plan, ...pixels, type: look.type, name: collageName(look.type, new Date()) },
    );
  const startOver = () => {
    reset();
    queue.clear();
    setViews({});
    setSizes({});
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
                  <CollagePanel
                    photos={photos}
                    ready={opened.ready}
                    failed={opened.failed}
                    waiting={opened.waiting}
                    plan={plan}
                    seams={seams}
                    layouts={layouts}
                    look={{ ...look, layout: layout?.id ?? 'fit' }}
                    pixels={pixels}
                    touched={Boolean(changes) || photos.some((p) => views[p.id])}
                    accent={tool.accent}
                    onLook={(patch) => setLook((l) => ({ ...l, ...patch }))}
                    onView={(id, view) => setViews((v) => ({ ...v, [id]: view }))}
                    onSwap={swap}
                    onSeam={(seam, share) =>
                      setSizes((all) => ({
                        ...all,
                        [key]: moveSeam(layout?.tree ?? 'photo', all[key] ?? {}, seam, share),
                      }))
                    }
                    onShuffle={shuffle}
                    onReset={() => {
                      setViews({});
                      setSizes({});
                    }}
                    onSave={run}
                  />
                ) : opened.failed.length ? (
                  <p role="alert" className="font-semibold">
                    {t('collage.noneOpened')}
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
                title={tn('collage.title', photos.length)}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <BoardScene accent={tool.accent} progress={story.progress} photos={thumbs} />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={t('collage.ready')}
                fileName={job.name}
                blob={job.blob}
                details={`${t('collage.details', {
                  photos: tn('collage.photos', photos.length),
                  w: job.width,
                  h: job.height,
                  size: formatBytes(job.blob.size),
                })}${job.shrunk ? ` ${t('collage.biggest')}` : ''}`}
                extra={<Result blob={job.blob} width={job.width} height={job.height} />}
                downloadLabel={t('collage.download')}
                actions={[
                  { label: t('collage.change'), onClick: reset },
                  { label: t('collage.again'), onClick: startOver },
                ]}
              />
            ) : (
              <ErrorCard
                title={t('collage.failed')}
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

function Result({ blob, width, height }: { blob: Blob; width: number; height: number }) {
  const { t } = useI18n();
  const url = useObjectUrl(blob);
  return url ? (
    <img
      src={url}
      alt={t('collage.finished')}
      width={width}
      height={height}
      className="mx-auto mt-6 h-auto max-h-80 w-auto max-w-full rounded-sm shadow-soft"
    />
  ) : null;
}
