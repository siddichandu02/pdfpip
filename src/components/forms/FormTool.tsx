import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { valuesFrom, type FormValues } from '../../lib/pdf/form-fields';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useFormsJob, useScanForm } from '../../workers/useFormsJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { type WaitStep } from '../wait/progress';
import { PencilScene } from '../wait/scenes/PencilScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { FormPanel } from './FormPanel';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

/** Fill PDF form: type into a form's fields, then lock them in or keep them fillable. */
export function FormTool({ tool }: { tool: ToolInfo }) {
  const { t, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`forms.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const file = queue.items[0]?.file;
  const { scan, rescan } = useScanForm(file);
  const { job: work, clock, start, reset } = useFormsJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const [thumb] = useThumbnails(job.status === 'running' && file ? [file] : [], 1);

  // Answers belong to one file; a new file starts from what it holds.
  const [draft, setDraft] = useState<{ file?: File; values?: FormValues }>({});
  const values =
    draft.file === file && draft.values
      ? draft.values
      : scan.status === 'done'
        ? valuesFrom(scan.fields)
        : null;
  const [flatten, setFlatten] = useState(true);
  const [last, setLast] = useState<{ changes: FormValues; flatten: boolean } | null>(null);

  const run = (changes: FormValues, lock: boolean) => {
    if (!file) return;
    setLast({ changes, flatten: lock });
    void start(file, changes, lock);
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
                  <FormPanel
                    key={`${file.name}|${file.size}|${file.lastModified}`}
                    file={file}
                    accent={tool.accent}
                    scan={scan}
                    values={values}
                    onValuesChange={(next) => setDraft({ file, values: next })}
                    flatten={flatten}
                    onFlattenChange={setFlatten}
                    onRescan={rescan}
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
                title={t('forms.title')}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <PencilScene
                    accent={tool.accent}
                    progress={story.progress}
                    thumb={thumb}
                    flatten={last?.flatten}
                  />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={job.changed > 0 ? t('forms.readyFilled') : t('forms.readyFlat')}
                fileName={job.name}
                blob={job.blob}
                details={t(job.flattened ? 'forms.detailsFlat' : 'forms.detailsOpen', {
                  size: formatBytes(job.blob.size),
                })}
                downloadLabel={t('forms.download')}
                actions={[
                  { label: t('forms.again'), onClick: startOver },
                  { label: t('forms.change'), onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title={t('forms.failed')}
                message={job.message}
                fileName={job.fileName}
                onRetry={() => last && run(last.changes, last.flatten)}
                onBack={reset}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
