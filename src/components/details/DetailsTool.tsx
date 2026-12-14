import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { cleanEdits, editsFrom, isWipe, type DetailEdits } from '../../lib/pdf/doc-details';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useDetailsJob, useReadDetails } from '../../workers/useDetailsJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { type WaitStep } from '../wait/progress';
import { FolderScene } from '../wait/scenes/FolderScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { DetailsPanel } from './DetailsPanel';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

/** Edit PDF metadata: change or remove what a PDF says about itself. */
export function DetailsTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`details.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const file = queue.items[0]?.file;
  const { details: read, reread } = useReadDetails(file);
  const { job: work, clock, start, reset } = useDetailsJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const [thumb] = useThumbnails(job.status === 'running' && file ? [file] : [], 1);

  // Edits belong to one file; a new file starts again from what it says.
  const [draft, setDraft] = useState<{ file?: File; edits?: DetailEdits }>({});
  const edits =
    draft.file === file && draft.edits
      ? draft.edits
      : read.status === 'done'
        ? editsFrom(read)
        : null;
  const setEdits = (next: DetailEdits) => setDraft({ file, edits: next });
  const [last, setLast] = useState<DetailEdits | null>(null);

  const run = (chosen: DetailEdits) => {
    if (!file) return;
    setLast(chosen);
    void start(file, cleanEdits(chosen));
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

  const wiped = last ? isWipe(last) : false;
  const newTitle = last ? cleanEdits(last).title : '';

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
                  <DetailsPanel
                    file={file}
                    accent={tool.accent}
                    read={read}
                    edits={edits}
                    onEditsChange={setEdits}
                    onReread={reread}
                    onClear={queue.clear}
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
                title={wiped ? t('details.titleWipe') : t('details.titleEdit')}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <FolderScene
                    accent={tool.accent}
                    progress={story.progress}
                    thumb={thumb}
                    title={newTitle}
                    wiped={wiped}
                  />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={job.wiped ? t('details.readyClean') : t('details.readyEdit')}
                fileName={job.name}
                blob={job.blob}
                details={
                  job.wiped
                    ? t('details.doneClean', { size: formatBytes(job.blob.size) })
                    : t('details.doneKept', {
                        details: tn('details.count', job.kept),
                        size: formatBytes(job.blob.size),
                      })
                }
                downloadLabel={t('details.download')}
                actions={[
                  { label: t('details.again'), onClick: startOver },
                  { label: t('details.change'), onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title={t('details.failed')}
                message={job.message}
                fileName={job.fileName}
                onRetry={() => last && run(last)}
                onBack={reset}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
