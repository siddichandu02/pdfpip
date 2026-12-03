import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { shrunkNote } from '../../lib/image/canvas-limit';
import { isHeic } from '../../lib/image/convert-names';
import { prefetchHeic } from '../../lib/image/heic';
import { defaultPhotoMark } from '../../lib/image/photo-mark';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import type { MarkPhotosSettings } from '../../workers/mark-photos-protocol';
import { useMarkPhotosJob } from '../../workers/useMarkPhotosJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { useObjectUrl } from '../result/useObjectUrl';
import { ZipContents } from '../result/ZipContents';
import { type WaitStep } from '../wait/progress';
import { PrintScene } from '../wait/scenes/PrintScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { ImageMarkPanel } from './ImageMarkPanel';
import { artBlobs, loadMarkLogo, type MarkLogo } from './markArt';
import { useMarkArt } from './useMarkArt';

const STEPS: readonly WaitStep[] = [
  { id: 'reading', label: 'Opening your photos' },
  { id: 'working', label: 'Rolling on the watermark' },
  { id: 'packing', label: 'Drying the prints' },
];

const photosWord = (n: number) => `${n} ${n === 1 ? 'photo' : 'photos'}`;

/** Watermark image: words or a logo over a batch of photos, painted in a worker. */
export function ImageMarkTool({ tool }: { tool: ToolInfo }) {
  const queue = useFileQueue(tool.id);
  const files = queue.items.map((i) => i.file);
  const { job: work, clock, start, reset } = useMarkPhotosJob(undefined, files.length > 0);
  const story = useStory(work, clock, STEPS);
  const job = story.job;
  const still = useStillMotion();
  const thumbs = useThumbnails(job.status === 'running' ? files : [], 4);

  // The mark is a preference, so it stays when the photos change.
  const [mark, setMark] = useState(() => defaultPhotoMark(new Date().getFullYear()));
  const [logo, setLogo] = useState<MarkLogo | null>(null);
  const [logoProblem, setLogoProblem] = useState<string | null>(null);
  const [dropWhite, setDropWhite] = useState(true);
  const art = useMarkArt(mark, logo, dropWhite);
  const [last, setLast] = useState<MarkPhotosSettings | null>(null);
  const markUrl = useObjectUrl(last?.art.light ?? null);

  const anyHeic = files.some(isHeic);
  useEffect(() => {
    if (anyHeic) prefetchHeic();
  }, [anyHeic]);

  // Only the latest logo pick counts; a big one may finish after a small one.
  const pick = useRef(0);
  const pickLogo = (file: File) => {
    const mine = ++pick.current;
    loadMarkLogo(file).then(
      (next) => {
        if (pick.current !== mine) return;
        setLogo(next);
        setLogoProblem(null);
      },
      () => {
        if (pick.current === mine)
          setLogoProblem(`${file.name} could not be opened as a picture. Try a PNG or JPG.`);
      },
    );
  };

  const starting = useRef(false);
  const run = async () => {
    if (!files.length || !art || starting.current) return;
    starting.current = true;
    try {
      const settings = { mark, art: await artBlobs(art) };
      setLast(settings);
      void start(files, settings);
    } finally {
      starting.current = false;
    }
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
  const many = files.length > 1;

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
          <motion.div key="files" {...swap} transition={{ duration: 0.22 }}>
            <ToolWorkbench
              tool={tool}
              queue={queue}
              footer={
                queue.items.length ? (
                  <ImageMarkPanel
                    items={queue.items}
                    mark={mark}
                    onChange={setMark}
                    art={art}
                    logo={logo}
                    logoProblem={logoProblem}
                    onPickLogo={pickLogo}
                    dropWhite={dropWhite}
                    onDropWhite={setDropWhite}
                    accent={tool.accent}
                    onSave={() => void run()}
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
            className="mt-12 max-w-xl sm:mt-16"
          >
            {job.status === 'running' ? (
              <WaitStage
                title={
                  many
                    ? `Watermarking ${photosWord(files.length)}`
                    : `Watermarking ${files[0]?.name ?? 'your photo'}`
                }
                steps={STEPS}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <PrintScene
                    accent={tool.accent}
                    progress={story.progress}
                    photos={thumbs}
                    mark={markUrl ?? undefined}
                    tiled={last?.mark.layout === 'tiled'}
                  />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={job.items.length > 1 ? 'Your watermarks are on' : 'Your watermark is on'}
                fileName={job.name}
                blob={job.blob}
                details={doneDetails(job.items, job.skipped)}
                extra={
                  job.items.length > 1 ? (
                    <ZipContents
                      blob={job.blob}
                      accent={tool.accent}
                      items={job.items.map((i) => ({ name: i.name, detail: formatBytes(i.after) }))}
                    />
                  ) : undefined
                }
                downloadLabel={job.items.length > 1 ? 'Download ZIP' : 'Download photo'}
                actions={[
                  { label: 'Watermark other photos', onClick: startOver },
                  { label: 'Change the watermark', onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                title={many ? 'Your photos were not watermarked' : 'Your photo was not watermarked'}
                message={job.message}
                fileName={job.fileName}
                reason={job.reason}
                onRetry={() => void run()}
                onBack={reset}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function doneDetails(
  items: readonly { name: string; after: number; shrunk?: boolean }[],
  skipped: readonly { name: string }[],
) {
  const size = items.reduce((n, i) => n + i.after, 0);
  const parts = [`${photosWord(items.length)}, ${formatBytes(size)}.`];
  const shrunk = shrunkNote(items.filter((i) => i.shrunk).map((i) => i.name));
  if (shrunk) parts.push(shrunk);
  if (skipped.length) {
    parts.push(
      `Left out ${skipped.map((s) => s.name).join(', ')}: ${skipped.length === 1 ? 'it' : 'they'} could not be opened.`,
    );
  }
  parts.push('Camera and location details removed.');
  return parts.join(' ');
}
