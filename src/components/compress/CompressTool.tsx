import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import type { CompressLevel } from '../../lib/pdf/compress';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useCompressJob } from '../../workers/useCompressJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import { type WaitStep } from '../wait/progress';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { SuitcaseScene } from '../wait/scenes/SuitcaseScene';
import { WaitStage } from '../wait/WaitStage';
import { SizeCompare } from './SizeCompare';

const STEP_IDS = ['reading', 'working', 'packing'] as const;
const LEVELS: readonly CompressLevel[] = ['light', 'balanced', 'strong'];

/** Compress PDF: pick a level, shrink it in a worker, show old vs new size. */
export function CompressTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`compress.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const { job: work, clock, start, reset } = useCompressJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const file = queue.items[0]?.file;
  const [thumb] = useThumbnails(job.status === 'running' && file ? [file] : [], 1);
  const [level, setLevel] = useState<CompressLevel>('balanced');

  const run = () => {
    if (file) start({ file, level });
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

  return (
    <AnimatePresence mode="wait" initial={false}>
      {job.status === 'idle' ? (
        <motion.div key="files" {...swap} transition={transition}>
          <ToolWorkbench
            tool={tool}
            queue={queue}
            footer={
              file ? (
                <CompressPanel
                  file={file}
                  accent={tool.accent}
                  level={level}
                  onLevelChange={setLevel}
                  onCompress={run}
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
              title={file ? t('compress.title', { name: file.name }) : t('compress.titleAny')}
              steps={steps}
              current={job.stage}
              progress={job.progress}
              accent={tool.accent}
              onSkip={story.skip}
              canSkip={story.canSkip}
              scene={<SuitcaseScene accent={tool.accent} progress={story.progress} thumb={thumb} />}
            />
          ) : job.status === 'done' ? (
            job.smaller ? (
              <DoneCard
                accent={tool.accent}
                title={t('compress.smaller')}
                fileName={job.name}
                blob={job.blob}
                details={job.shrunk > 0 ? tn('compress.photos', job.shrunk) : t('compress.extras')}
                extra={<SizeCompare before={job.before} after={job.after} accent={tool.accent} />}
                downloadLabel={t('compress.download')}
                actions={[
                  { label: t('compress.again'), onClick: startOver },
                  { label: t('compress.otherLevel'), onClick: reset },
                ]}
              />
            ) : (
              <DoneCard
                accent={tool.accent}
                title={t('compress.lean')}
                fileName={file?.name ?? job.name}
                blob={job.blob}
                details={t('compress.leanDetails', { size: formatBytes(job.before) })}
                downloadLabel={t('compress.downloadOriginal')}
                actions={[
                  ...(level === 'strong'
                    ? []
                    : [{ label: t('compress.tryStrong'), onClick: reset }]),
                  { label: t('compress.again'), onClick: startOver },
                ]}
              />
            )
          ) : (
            <ErrorCard
              reason={job.reason}
              title={t('compress.failed')}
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

interface CompressPanelProps {
  file: File;
  accent: Accent;
  level: CompressLevel;
  onLevelChange: (level: CompressLevel) => void;
  onCompress: () => void;
}

function CompressPanel({ file, accent, level, onLevelChange, onCompress }: CompressPanelProps) {
  const { t } = useI18n();
  const options: readonly SegmentOption<CompressLevel>[] = LEVELS.map((id) => ({
    id,
    label: t(`compress.${id}`),
  }));
  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <h2 className="font-display text-xl font-bold tracking-tight">{t('compress.heading')}</h2>
      <p className="mt-1 mb-5 text-sm text-muted">{t('compress.intro')}</p>
      <Segmented
        legend={t('compress.level')}
        hideLegend
        options={options}
        value={level}
        onChange={onLevelChange}
        accent={accent}
        hint={t(`compress.${level}Hint`)}
      />
      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">
          {t('compress.note', { name: file.name, size: formatBytes(file.size) })}
        </p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={onCompress}
          className="shrink-0"
          icon={<SqueezeIcon />}
        >
          {t('compress.button')}
        </Button>
      </div>
    </div>
  );
}

/** Two arrows pressing a page flat. */
function SqueezeIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
      <path
        d="M10 1.5v5m0 0L7.5 4M10 6.5 12.5 4M10 18.5v-5m0 0L7.5 16m2.5-2.5 2.5 2.5M4 10h12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
