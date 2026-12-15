import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { isHeic } from '../../lib/image/convert-names';
import { prefetchHeic } from '../../lib/image/heic';
import {
  colorName,
  extractPalette,
  MAX_PICKED,
  orderSwatches,
  paletteName,
  toHex,
  type Rgb,
  type Spot,
  type Swatch,
} from '../../lib/image/palette';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { usePaletteJob } from '../../workers/usePaletteJob';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { useObjectUrl } from '../result/useObjectUrl';
import { type WaitStep } from '../wait/progress';
import { PaintScene } from '../wait/scenes/PaintScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import type { PaletteSettingsState } from './PaletteFields';
import { PalettePanel } from './PalettePanel';
import { useCopy } from './useCopy';
import { MAX_PALETTE_PHOTOS, usePalettePhotos } from './usePalettePhotos';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

const FIRST: PaletteSettingsState = { count: 6, order: 'amount', skipEdges: false };

/** Colour palette extractor: the main colours of photos, to copy or save as code. */
export function PaletteTool({ tool }: { tool: ToolInfo }) {
  const { t, tn, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`colors.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const { photos, ready, failed, waiting } = usePalettePhotos(queue.items);
  const { job: work, clock, start, reset } = usePaletteJob(undefined, queue.items.length > 0);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const first = photos[0]?.file;
  const thumbs = useThumbnails(job.status === 'running' && first ? [first] : [], 1);
  const copier = useCopy();

  const [settings, setSettings] = useState<PaletteSettingsState>(FIRST);
  const [picked, setPicked] = useState<Swatch[]>([]);
  const [current, setCurrent] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const [selected, setSelected] = useState(0);

  const found = useMemo(
    () =>
      ready
        ? extractPalette(
            photos.map((p) => p.sample),
            { count: settings.count, skipEdges: settings.skipEdges },
          )
        : [],
    [ready, photos, settings.count, settings.skipEdges],
  );
  const swatches = useMemo(
    () => [...orderSwatches(found, settings.order), ...picked],
    [found, settings.order, picked],
  );
  const shown = Math.min(selected, Math.max(0, swatches.length - 1));

  const heic = queue.items.some((i) => isHeic(i.file));
  useEffect(() => {
    if (heic) prefetchHeic();
  }, [heic]);

  const pick = (rgb: Rgb, spot: Spot | null) => {
    if (picked.length >= MAX_PICKED) return;
    const hex = toHex(rgb);
    setPicked((list) => [
      ...list,
      { hex, rgb, share: 0, name: colorName(rgb), spot, picked: true },
    ]);
    setSelected(swatches.length);
    void copier.copy(
      hex.toUpperCase(),
      'picked',
      t('colors.pickedSaid', { hex: hex.toUpperCase() }),
    );
  };
  const remove = (i: number) => {
    const p = i - found.length;
    setPicked((list) => list.filter((_, j) => j !== p));
    setSelected((s) => Math.max(0, s >= i ? s - 1 : s));
  };

  const run = () => {
    if (!first || !swatches.length) return;
    void start([first], { swatches, name: paletteName(first.name) });
  };
  const startOver = () => {
    reset();
    queue.clear();
    setPicked([]);
    setCurrent(0);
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

  const notes = [
    failed.length ? tn('colors.leftOut', failed.length, { names: failed.join(', ') }) : '',
    waiting > 0 ? tn('colors.tooMany', waiting, { max: MAX_PALETTE_PHOTOS }) : '',
  ].filter(Boolean);

  return (
    <div ref={top} className="scroll-mt-24">
      <AnimatePresence mode="wait" initial={false}>
        {job.status === 'idle' ? (
          <motion.div key="files" {...move} transition={{ duration: 0.22 }}>
            <ToolWorkbench
              tool={tool}
              queue={queue}
              footer={
                <div className="flex flex-col gap-4">
                  {notes.length ? (
                    <p role="status" className="font-semibold">
                      {notes.join(' ')}
                    </p>
                  ) : null}
                  {ready && swatches.length ? (
                    <PalettePanel
                      photos={photos}
                      current={Math.min(current, photos.length - 1)}
                      onCurrent={setCurrent}
                      swatches={swatches}
                      active={active}
                      selected={shown}
                      onActive={setActive}
                      onSelect={setSelected}
                      settings={settings}
                      onSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))}
                      onPick={pick}
                      canPick={picked.length < MAX_PICKED}
                      onRemove={remove}
                      copier={copier}
                      onReset={() => {
                        setSettings(FIRST);
                        setPicked([]);
                        setSelected(0);
                      }}
                      onRun={run}
                    />
                  ) : queue.items.length > failed.length ? (
                    <p role="status" className="text-muted">
                      {t('colors.readingColours')}
                    </p>
                  ) : null}
                </div>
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
                title={t('colors.title', { name: first?.name ?? '' })}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <PaintScene
                    accent={tool.accent}
                    progress={story.progress}
                    photo={thumbs[0]}
                    colors={swatches.map((s) => s.hex)}
                  />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={t('colors.ready')}
                fileName={job.name}
                blob={job.blob}
                details={t('colors.details', {
                  colours: tn('colors.colours', swatches.length),
                  files: job.files.join(', '),
                })}
                extra={<Card blob={job.card} />}
                downloadLabel={t('colors.download')}
                actions={[
                  { label: t('colors.change'), onClick: reset },
                  { label: t('colors.again'), onClick: startOver },
                ]}
              />
            ) : (
              <ErrorCard
                title={t('colors.failed')}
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

function Card({ blob }: { blob: Blob }) {
  const { t } = useI18n();
  const url = useObjectUrl(blob);
  return url ? (
    <img
      src={url}
      alt={t('colors.card')}
      className="mx-auto mt-6 h-auto max-h-80 w-auto max-w-full rounded-lg"
    />
  ) : null;
}
