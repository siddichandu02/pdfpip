import { AnimatePresence, motion } from 'framer-motion';
import { useState, type CSSProperties } from 'react';
import { useI18n } from '../../i18n';
import { photoBox, type CollagePlan } from '../../lib/image/collage';
import { MAX_PHOTOS, type Layout, type Seam } from '../../lib/image/collage-layout';
import { CENTERED, clampView, type CropView } from '../../lib/image/resize-names';
import { useStillMotion } from '../../useStillMotion';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { ToneSlider } from '../watermark/ToneSlider';
import { CollageBoard } from './CollageBoard';
import { CollageFields, ShapePicker } from './CollageFields';
import type { CollageLook } from './collageLook';
import { LayoutPicker } from './LayoutPicker';
import type { CollagePhoto } from './usePhotos';

/** File names joined the way the page language joins a list. */
const names = (list: readonly string[], locale: string) => {
  try {
    return new Intl.ListFormat(locale, { type: 'conjunction' }).format(list);
  } catch {
    return list.join(', ');
  }
};

/** The live board next to its settings. */
export function CollagePanel({
  photos,
  ready,
  failed,
  waiting,
  plan,
  seams,
  layouts,
  look,
  pixels,
  touched,
  accent,
  onLook,
  onView,
  onSwap,
  onSeam,
  onShuffle,
  onReset,
  onSave,
}: {
  photos: readonly CollagePhoto[];
  ready: boolean;
  failed: readonly string[];
  waiting: number;
  plan: CollagePlan;
  seams: readonly Seam[];
  layouts: readonly Layout[];
  look: CollageLook;
  pixels: { width: number; height: number };
  /** Something was moved, zoomed or resized by hand. */
  touched: boolean;
  accent: Accent;
  onLook: (patch: Partial<CollageLook>) => void;
  onView: (id: string, view: CropView) => void;
  onSwap: (from: string, to: string) => void;
  onSeam: (seam: Seam, share: number) => void;
  onShuffle: () => void;
  onReset: () => void;
  onSave: () => void;
}) {
  const { t, tn, locale } = useI18n();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const at = photos.findIndex((p) => p.id === pickedId);
  const tones = photos.flatMap((p) => p.tone ?? []);
  const enough = photos.length > 1;

  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <h2 className="font-display text-xl font-bold tracking-tight">{t('collage.yours')}</h2>
      <p className="mt-1 text-sm text-muted">
        {enough ? t('collage.howTo') : t('collage.oneMore')}
      </p>
      {failed.length || waiting ? (
        <div role="status" className="mt-3 text-sm font-semibold">
          {failed.length ? (
            <p className="break-words">
              {tn('collage.leftOut', failed.length, { names: names(failed, locale) })}
            </p>
          ) : null}
          {waiting ? <p>{tn('collage.tooMany', waiting, { max: MAX_PHOTOS })}</p> : null}
        </div>
      ) : null}

      <div
        className="mt-6 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] lg:gap-8"
        style={{ '--pick': `var(--${accent})` } as CSSProperties}
      >
        {/* On phones the board stays in view while the settings scroll under it. */}
        <div className="contents lg:block lg:min-w-0">
          <div className="contents lg:sticky lg:top-24 lg:block">
            <div className="sticky top-16 z-10 -mx-5 -my-3 bg-canvas-raised px-5 py-3 [--stage:36svh] sm:-mx-7 sm:px-7 lg:static lg:m-0 lg:bg-transparent lg:p-0 lg:[--stage:32rem]">
              <CollageBoard
                plan={plan}
                seams={seams}
                photos={photos}
                picked={pickedId}
                accent={accent}
                onPick={setPickedId}
                onView={onView}
                onSwap={onSwap}
                onSeam={onSeam}
              />
            </div>
            <div className="lg:mt-5">
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" size="sm" onClick={onShuffle} disabled={!enough}>
                  {t('collage.shuffle')}
                </Button>
                {touched ? (
                  <Button variant="ghost" size="sm" onClick={onReset}>
                    {t('collage.undo')}
                  </Button>
                ) : null}
              </div>
              <AnimatePresence initial={false}>
                {at >= 0 ? (
                  <PhotoBar
                    key="bar"
                    photos={photos}
                    index={at}
                    plan={plan}
                    accent={accent}
                    onView={onView}
                    onSwap={onSwap}
                    onClose={() => setPickedId(null)}
                  />
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </div>
        {/* Focus moved by keyboard stops clear of the pinned board and the button dock. */}
        <div className="flex min-w-0 flex-col gap-6 max-lg:[&_:is(label,input)]:scroll-mt-[calc(36svh+7rem)] max-lg:[&_:is(label,input)]:scroll-mb-28">
          <ShapePicker value={look.shape} accent={accent} onChange={(shape) => onLook({ shape })} />
          {layouts.length > 1 ? (
            <LayoutPicker
              layouts={layouts}
              value={look.layout}
              board={plan}
              tones={photos.map((p) => p.tone)}
              accent={accent}
              onChange={(layout) => onLook({ layout })}
            />
          ) : null}
          <CollageFields
            look={look}
            onChange={onLook}
            tones={tones}
            pixels={pixels}
            accent={accent}
          />
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">{enough ? t('collage.madeHere') : t('collage.twoEnough')}</p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={onSave}
          disabled={!enough || !ready}
          className="shrink-0"
        >
          {t('collage.button')}
        </Button>
      </div>
    </div>
  );
}

/** What can be done with the picked photo, without dragging. */
function PhotoBar({
  photos,
  index,
  plan,
  accent,
  onView,
  onSwap,
  onClose,
}: {
  photos: readonly CollagePhoto[];
  index: number;
  plan: CollagePlan;
  accent: Accent;
  onView: (id: string, view: CropView) => void;
  onSwap: (from: string, to: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const still = useStillMotion();
  const photo = photos[index];
  const frame = plan.frames[index];
  if (!photo || !frame) return null;
  const view = plan.views[index] ?? CENTERED;
  const before = photos[index - 1];
  const after = photos[index + 1];
  const box = photoBox(frame, plan.style);
  const set = (next: CropView) =>
    onView(
      photo.id,
      photo.canvas
        ? clampView(photo.canvas.width, photo.canvas.height, box.width / box.height, next)
        : next,
    );
  return (
    <motion.div
      initial={still ? { opacity: 0 } : { opacity: 0, height: 0 }}
      animate={still ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
      exit={still ? { opacity: 0 } : { opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className="overflow-hidden"
    >
      <section
        aria-label={t('collage.picked')}
        className="mt-4 rounded-xl border border-line bg-canvas/50 p-4"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate font-semibold" title={photo.file.name}>
            {photo.file.name}
          </p>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('collage.done')}
          </Button>
        </div>
        <div className="mt-2">
          <ToneSlider
            id="collage-zoom"
            label={t('collage.zoom')}
            value={Math.round(view.zoom * 100)}
            min={100}
            max={400}
            step={5}
            accent={accent}
            shown={`${Math.round(view.zoom * 100)}%`}
            ends={[t('collage.fillFrame'), t('collage.closeUp')]}
            onChange={(v) => set({ ...view, zoom: v / 100 })}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={!before}
            onClick={() => before && onSwap(photo.id, before.id)}
          >
            {t('collage.swapBack')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={!after}
            onClick={() => after && onSwap(photo.id, after.id)}
          >
            {t('collage.swapNext')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => set(CENTERED)}>
            {t('collage.centre')}
          </Button>
        </div>
      </section>
    </motion.div>
  );
}
