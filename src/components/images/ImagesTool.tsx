import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useId, useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import {
  DEFAULT_OPTIONS,
  type ImagesOptions,
  type Margin,
  type Orientation,
  type PageSize,
} from '../../lib/pdf/page-layout';
import { hasHeic, prefetchHeic } from '../../lib/image/heic';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useImagesJob } from '../../workers/useImagesJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue, type QueuedFile } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import { type WaitStep } from '../wait/progress';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { ScrapbookScene } from '../wait/scenes/ScrapbookScene';
import { WaitStage } from '../wait/WaitStage';
import { PagePreview } from './PagePreview';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

/** Images to PDF: order photos, pick a page layout, build the PDF in a worker. */
export function ImagesTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`images.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const { job: work, clock, start, reset } = useImagesJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const photos = useThumbnails(job.status === 'running' ? queue.items.map((i) => i.file) : []);
  const still = useStillMotion();
  const [options, setOptions] = useState<ImagesOptions>(DEFAULT_OPTIONS);
  const count = queue.items.length;
  const anyHeic = hasHeic(queue.items.map((i) => i.file));
  // Fetch the HEIC decoder as soon as a HEIC photo is added, so the PDF can be made offline too.
  useEffect(() => {
    if (anyHeic) prefetchHeic();
  }, [anyHeic]);

  const run = () =>
    void start(
      queue.items.map((i) => i.file),
      options,
    );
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

  return (
    <AnimatePresence mode="wait" initial={false}>
      {job.status === 'idle' ? (
        <motion.div key="files" {...swap} transition={transition}>
          <ToolWorkbench
            tool={tool}
            queue={queue}
            footer={
              count > 0 ? (
                <LayoutPanel
                  items={queue.items}
                  accent={tool.accent}
                  options={options}
                  onChange={setOptions}
                  onMake={run}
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
              title={tn('images.title', count)}
              steps={steps}
              current={job.stage}
              progress={job.progress}
              accent={tool.accent}
              onSkip={story.skip}
              canSkip={story.canSkip}
              scene={
                <ScrapbookScene accent={tool.accent} progress={story.progress} photos={photos} />
              }
            />
          ) : job.status === 'done' ? (
            <DoneCard
              accent={tool.accent}
              title={t('images.ready')}
              fileName={job.name}
              blob={job.blob}
              details={t('images.details', {
                pages: tn('list.pages', job.pages),
                size: formatBytes(job.blob.size),
              })}
              downloadLabel={t('images.download')}
              actions={[
                { label: t('images.again'), onClick: startOver },
                { label: t('images.layoutAgain'), onClick: reset },
              ]}
            />
          ) : (
            <ErrorCard
              reason={job.reason}
              title={t('images.failed')}
              message={job.message}
              fileName={job.fileName}
              onRetry={run}
              onBack={reset}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface LayoutPanelProps {
  items: readonly QueuedFile[];
  accent: Accent;
  options: ImagesOptions;
  onChange: (options: ImagesOptions) => void;
  onMake: () => void;
}

function LayoutPanel({ items, accent, options, onChange, onMake }: LayoutPanelProps) {
  const { t } = useI18n();
  const sizes: readonly SegmentOption<PageSize>[] = [
    { id: 'a4', label: 'A4' },
    { id: 'letter', label: t('images.letter') },
    { id: 'fit', label: t('images.fit') },
  ];
  const orientations: readonly SegmentOption<Orientation>[] = [
    { id: 'auto', label: t('images.auto') },
    { id: 'portrait', label: t('images.portrait'), icon: <SheetIcon wide={false} /> },
    { id: 'landscape', label: t('images.landscape'), icon: <SheetIcon wide /> },
  ];
  const margins: readonly SegmentOption<Margin>[] = [
    { id: 'none', label: t('images.none') },
    { id: 'small', label: t('images.small') },
    { id: 'large', label: t('images.large') },
  ];
  const [shown, setShown] = useState(0);
  const at = Math.min(shown, items.length - 1);
  const item = items[at];
  const hintId = useId();
  const fit = options.size === 'fit';
  const set = <K extends keyof ImagesOptions>(key: K, value: ImagesOptions[K]) =>
    onChange({ ...options, [key]: value });

  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:gap-8">
        <figure className="flex shrink-0 flex-col items-center">
          {item ? (
            <PagePreview
              key={item.id}
              file={item.file}
              options={options}
              accent={accent}
              behind={items.length - 1 - at}
            />
          ) : null}
          <figcaption className="mt-2 flex items-center gap-1 text-sm text-muted">
            <PreviewStep
              label={t('images.previous')}
              disabled={at === 0}
              onClick={() => setShown(at - 1)}
              back
            />
            <span aria-live="polite" className="min-w-24 text-center tabular-nums">
              {t('images.pageOf', { page: at + 1, count: items.length })}
            </span>
            <PreviewStep
              label={t('images.next')}
              disabled={at >= items.length - 1}
              onClick={() => setShown(at + 1)}
            />
          </figcaption>
        </figure>

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <h2 className="font-display text-xl font-bold tracking-tight">{t('images.layout')}</h2>
          <Segmented
            legend={t('images.size')}
            options={sizes}
            value={options.size}
            onChange={(v) => set('size', v)}
            accent={accent}
          />
          <Segmented
            legend={t('images.orientation')}
            options={orientations}
            value={options.orientation}
            onChange={(v) => set('orientation', v)}
            accent={accent}
            disabled={fit}
            hint={
              fit
                ? t('images.fitHint')
                : options.orientation === 'auto'
                  ? t('images.autoHint')
                  : undefined
            }
          />
          <Segmented
            legend={t('images.margin')}
            options={margins}
            value={options.margin}
            onChange={(v) => set('margin', v)}
            accent={accent}
          />
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p id={hintId} className="text-muted">
          {items.length === 1 ? t('images.oneNote') : t('images.manyNote')}
        </p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={onMake}
          aria-describedby={hintId}
          className="shrink-0"
          icon={<AlbumIcon />}
        >
          {items.length === 1
            ? t('images.button')
            : t('images.buttonMany', { count: items.length })}
        </Button>
      </div>
    </div>
  );
}

function PreviewStep({
  label,
  disabled,
  onClick,
  back,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  back?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full transition-colors hover:bg-surface-strong hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent pointer-coarse:size-11"
    >
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
        <path
          d={back ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function SheetIcon({ wide }: { wide: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className="hidden size-4 sm:block"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      {wide ? (
        <rect x="3" y="5.5" width="14" height="9" rx="1.6" />
      ) : (
        <rect x="5.5" y="3" width="9" height="14" rx="1.6" />
      )}
    </svg>
  );
}

function AlbumIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-full"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    >
      <path d="M10 5.5C8.5 4.3 6.3 4 3.5 4.3v11c2.8-.3 5 0 6.5 1.2 1.5-1.2 3.7-1.5 6.5-1.2v-11c-2.8-.3-5 0-6.5 1.2Z" />
      <path d="M10 5.5v11" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}
