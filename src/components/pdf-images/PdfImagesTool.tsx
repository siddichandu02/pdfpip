import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { DEFAULT_IMAGE_OPTIONS, type PageImageOptions } from '../../lib/pdf/page-images';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { usePageImagesJob } from '../../workers/usePageImagesJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { ZipContents } from '../result/ZipContents';
import { type WaitStep } from '../wait/progress';
import { CameraScene } from '../wait/scenes/CameraScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { PdfImagesPanel } from './PdfImagesPanel';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

/** PDF to images: every page (or the ones picked) as a PNG or JPG, zipped when there are several. */
export function PdfImagesTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`pdfImages.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const { job: work, clock, start, reset } = usePageImagesJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const file = queue.items[0]?.file;
  const [thumb] = useThumbnails(job.status === 'running' && file ? [file] : [], 1);
  // Options are a preference, so they stay when the file changes (page choice does not).
  const [options, setOptions] = useState<PageImageOptions>(DEFAULT_IMAGE_OPTIONS);
  const [last, setLast] = useState<{ options: PageImageOptions; pages: number[] }>({
    options: DEFAULT_IMAGE_OPTIONS,
    pages: [],
  });
  const [heldFile, setHeldFile] = useState(file);
  if (heldFile !== file) {
    setHeldFile(file);
    setOptions((o) => ({ ...o, which: 'all', ranges: '' }));
  }

  const run = (opts: PageImageOptions, pages: number[]) => {
    if (!file || pages.length === 0) return;
    setLast({ options: opts, pages });
    void start(file, pages, opts);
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

  const kind = last.options.format.toUpperCase();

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
                  <PdfImagesPanel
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
                title={tn('pdfImages.title', last.pages.length)}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <CameraScene
                    accent={tool.accent}
                    progress={story.progress}
                    thumb={thumb}
                    pages={last.pages}
                  />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={t(job.files.length > 1 ? 'pdfImages.readyMany' : 'pdfImages.readyOne')}
                fileName={job.name}
                blob={job.blob}
                details={
                  job.files.length > 1
                    ? t('pdfImages.doneMany', {
                        pictures: tn('pdfImages.pictures', job.files.length),
                        kind,
                        size: formatBytes(job.blob.size),
                      })
                    : t('pdfImages.doneOne', {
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
                downloadLabel={
                  job.files.length > 1
                    ? t('pdfImages.downloadZip')
                    : t('pdfImages.download', { kind })
                }
                actions={[
                  { label: t('pdfImages.again'), onClick: startOver },
                  { label: t('pdfImages.change'), onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title={t('pdfImages.failed')}
                message={job.message}
                fileName={job.fileName}
                onRetry={() => run(last.options, last.pages)}
                onBack={reset}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
