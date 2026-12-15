import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { DEFAULT_MARK_OPTIONS, markCss, type MarkOptions } from '../../lib/pdf/watermark-layout';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useWatermarkJob } from '../../workers/useWatermarkJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { type WaitStep } from '../wait/progress';
import { RollerScene } from '../wait/scenes/RollerScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { loadMarkPicture, type MarkPicture } from './markPicture';
import { quickWords } from './quickWords';
import { WatermarkPanel } from './WatermarkPanel';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

/** Keep the picture's preview URL alive only while it is in use. */
function usePicture() {
  const { t } = useI18n();
  const [state, setState] = useState<{ picture: MarkPicture | null; problem: string | null }>({
    picture: null,
    problem: null,
  });
  const current = useRef<MarkPicture | null>(null);
  useEffect(
    () => () => {
      if (current.current) URL.revokeObjectURL(current.current.url);
    },
    [],
  );
  const pick = (file: File) => {
    loadMarkPicture(file).then(
      (picture) => {
        if (current.current) URL.revokeObjectURL(current.current.url);
        current.current = picture;
        setState({ picture, problem: null });
      },
      () =>
        setState((s) => ({
          ...s,
          problem: t('watermark.pictureFailed', { name: file.name }),
        })),
    );
  };
  return { ...state, pick };
}

/** Watermark PDF: words or a picture over every page, live preview, saved in a worker. */
export function WatermarkTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`watermark.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const { job: work, clock, start, reset } = useWatermarkJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const file = queue.items[0]?.file;
  const [thumb] = useThumbnails(job.status === 'running' && file ? [file] : [], 1);
  // Options are a preference, so they stay when the file changes.
  // The first word is the language's own "confidential".
  const [options, setOptions] = useState<MarkOptions>(() => ({
    ...DEFAULT_MARK_OPTIONS,
    text: quickWords(locale)[0] ?? DEFAULT_MARK_OPTIONS.text,
  }));
  const [last, setLast] = useState<MarkOptions>(DEFAULT_MARK_OPTIONS);
  const { picture, problem, pick } = usePicture();

  const run = (opts: MarkOptions) => {
    if (!file) return;
    setLast(opts);
    start({
      file,
      options: opts,
      // Copy the bytes so the worker transfer never empties the preview's copy.
      image:
        opts.kind === 'image' && picture
          ? { bytes: picture.image.bytes.slice(0), type: picture.image.type }
          : undefined,
    });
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
                  <WatermarkPanel
                    file={file}
                    accent={tool.accent}
                    options={options}
                    onOptionsChange={setOptions}
                    picture={picture}
                    pictureProblem={problem}
                    onPickPicture={pick}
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
                title={t('watermark.title')}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <RollerScene
                    accent={tool.accent}
                    progress={story.progress}
                    thumb={thumb}
                    mark={{
                      text: last.kind === 'text' ? last.text : undefined,
                      picture: last.kind === 'image' ? picture?.url : undefined,
                      color: markCss(last.color),
                      angle: last.angle,
                      tiled: last.layout === 'tiled',
                    }}
                  />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={t('watermark.ready')}
                fileName={job.name}
                blob={job.blob}
                details={t('watermark.details', {
                  pages: tn('watermark.pages', job.pages),
                  marks: tn('watermark.marks', job.perPage),
                  size: formatBytes(job.blob.size),
                })}
                downloadLabel={t('watermark.download')}
                actions={[
                  { label: t('watermark.again'), onClick: startOver },
                  { label: t('watermark.change'), onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title={t('watermark.failed')}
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
