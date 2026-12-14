import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { isHeic } from '../../lib/image/convert-names';
import { prefetchHeic } from '../../lib/image/heic';
import { framedName, type ShotLook } from '../../lib/image/beautify';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useBeautifyJob } from '../../workers/useBeautifyJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { useObjectUrl } from '../result/useObjectUrl';
import { type WaitStep } from '../wait/progress';
import { FrameScene } from '../wait/scenes/FrameScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { FIRST_LOOK, frameFor, type ShotSave } from './shotLook';
import { ShotPanel } from './ShotPanel';
import { useShot } from './useShot';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

const FIRST_SAVE: ShotSave = { scale: 1, type: 'image/png' };

/** Screenshot beautifier: frame a screenshot on a background, live, then save it full size. */
export function ShotTool({ tool }: { tool: ToolInfo }) {
  const { t, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`shot.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const file = queue.items[0]?.file;
  const opened = useShot(file);
  const { job: work, clock, start, reset } = useBeautifyJob(undefined, Boolean(file));
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const thumbs = useThumbnails(job.status === 'running' && file ? [file] : [], 1);

  const [look, setLook] = useState<ShotLook>(FIRST_LOOK);
  const [save, setSave] = useState<ShotSave>(FIRST_SAVE);
  // Each new screenshot starts in the frame that suits its shape.
  const shot = opened.status === 'open' ? opened.shot : null;
  const suited = shot ? frameFor(shot.width, shot.height) : null;
  const [seen, setSeen] = useState<File | null>(null);
  if (shot && file && seen !== file) {
    setSeen(file);
    setLook((l) => ({ ...l, frame: suited ?? l.frame }));
  }

  const heic = file ? isHeic(file) : false;
  useEffect(() => {
    if (heic) prefetchHeic();
  }, [heic]);

  const type = look.ground.kind === 'clear' ? 'image/png' : save.type;
  const run = () => {
    if (!file) return;
    void start([file], { look, scale: save.scale, type, name: framedName(file.name, type) });
  };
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
                shot ? (
                  <ShotPanel
                    shot={shot}
                    look={look}
                    save={save}
                    accent={tool.accent}
                    onLook={(patch) => setLook((l) => ({ ...l, ...patch }))}
                    onSaveChange={(patch) => setSave((s) => ({ ...s, ...patch }))}
                    onReset={() => {
                      setLook({ ...FIRST_LOOK, frame: suited ?? FIRST_LOOK.frame });
                      setSave(FIRST_SAVE);
                    }}
                    onRun={run}
                  />
                ) : opened.status === 'failed' ? (
                  <p role="alert" className="font-semibold">
                    {t('shot.cantOpen', { name: opened.file.name })}
                  </p>
                ) : opened.status === 'opening' ? (
                  <p role="status" className="text-muted">
                    {t('shot.opening')}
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
                title={t('shot.title', { name: file?.name ?? '' })}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <FrameScene accent={tool.accent} progress={story.progress} photo={thumbs[0]} />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={t('shot.ready')}
                fileName={job.name}
                blob={job.blob}
                details={`${t('shot.details', {
                  width: String(job.width),
                  height: String(job.height),
                  size: formatBytes(job.blob.size),
                })}${job.shrunk ? ` ${t('shot.biggest')}` : ''}`}
                extra={<Result blob={job.blob} width={job.width} height={job.height} />}
                downloadLabel={t('shot.download')}
                actions={[
                  { label: t('shot.change'), onClick: reset },
                  { label: t('shot.again'), onClick: startOver },
                ]}
              />
            ) : (
              <ErrorCard
                title={t('shot.failed')}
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
  const url = useObjectUrl(blob);
  const { t } = useI18n();
  return url ? (
    <img
      src={url}
      alt={t('shot.resultAlt')}
      width={width}
      height={height}
      className="shot-checker mx-auto mt-6 h-auto max-h-80 w-auto max-w-full rounded-sm"
    />
  ) : null;
}
