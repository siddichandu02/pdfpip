import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n, type I18n } from '../../i18n';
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

const STEP_IDS = ['reading', 'working', 'packing'] as const;

/** Watermark image: words or a logo over a batch of photos, painted in a worker. */
export function ImageMarkTool({ tool }: { tool: ToolInfo }) {
  const i18n = useI18n();
  const { t, tn, locale } = i18n;
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`imageMark.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const files = queue.items.map((i) => i.file);
  const { job: work, clock, start, reset } = useMarkPhotosJob(undefined, files.length > 0);
  const story = useStory(work, clock, steps);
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
        if (pick.current === mine) setLogoProblem(t('imageMark.logoFailed', { name: file.name }));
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
                    ? t('imageMark.titleMany', {
                        photos: tn('imageMark.photos', files.length),
                      })
                    : t('imageMark.titleOne', { name: files[0]?.name ?? '' })
                }
                steps={steps}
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
                title={tn('imageMark.ready', job.items.length)}
                fileName={job.name}
                blob={job.blob}
                details={doneDetails(job.items, job.skipped, i18n)}
                extra={
                  job.items.length > 1 ? (
                    <ZipContents
                      blob={job.blob}
                      accent={tool.accent}
                      items={job.items.map((i) => ({ name: i.name, detail: formatBytes(i.after) }))}
                    />
                  ) : undefined
                }
                downloadLabel={
                  job.items.length > 1 ? t('imageMark.downloadZip') : t('imageMark.downloadPhoto')
                }
                actions={[
                  { label: t('imageMark.again'), onClick: startOver },
                  { label: t('imageMark.change'), onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                title={tn('imageMark.failed', files.length)}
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
  { t, tn }: I18n,
) {
  const size = items.reduce((n, i) => n + i.after, 0);
  const parts = [
    t('imageMark.summary', {
      photos: tn('imageMark.photos', items.length),
      size: formatBytes(size),
    }),
  ];
  const shrunk = items.filter((i) => i.shrunk).map((i) => i.name);
  if (shrunk.length)
    parts.push(tn('imageMark.shrunk', shrunk.length, { names: shrunk.join(', ') }));
  if (skipped.length) {
    parts.push(
      tn('imageMark.leftOut', skipped.length, { names: skipped.map((s) => s.name).join(', ') }),
    );
  }
  parts.push(t('imageMark.cleaned'));
  return parts.join(' ');
}
