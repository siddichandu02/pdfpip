import type { CSSProperties } from 'react';
import { useI18n } from '../../i18n';
import { frameDelays, frameOrder, playTime, secondsText, type GifLook } from '../../lib/image/gif';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import type { CollagePhoto } from '../collage/usePhotos';
import { FlipPreview } from './FlipPreview';
import { GifFields } from './GifFields';

/** The live preview next to its settings. */
export function GifPanel({
  photos,
  ready,
  failed,
  waiting,
  look,
  pixels,
  max,
  accent,
  onLook,
  onSave,
}: {
  photos: readonly CollagePhoto[];
  ready: boolean;
  failed: readonly string[];
  waiting: number;
  look: GifLook;
  pixels: { width: number; height: number };
  /** Most photos one GIF takes. */
  max: number;
  accent: Accent;
  onLook: (patch: Partial<GifLook>) => void;
  onSave: () => void;
}) {
  const { t, tn, locale } = useI18n();
  const enough = photos.length > 1;
  const order = frameOrder(photos.length, look.bounce);
  const length = playTime(frameDelays(order, look.delay, look.holdLast));

  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <h2 className="font-display text-xl font-bold tracking-tight">{t('gif.yourGif')}</h2>
      <p className="mt-1 text-sm text-muted">{enough ? t('gif.order') : t('gif.oneMore')}</p>
      {failed.length || waiting ? (
        <div role="status" className="mt-3 text-sm font-semibold">
          {failed.length ? (
            <p className="break-words">
              {tn('gif.leftOut', failed.length, { names: failed.join(', ') })}
            </p>
          ) : null}
          {waiting ? <p>{tn('gif.tooMany', waiting, { max })}</p> : null}
        </div>
      ) : null}

      <div
        className="mt-6 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] lg:gap-8"
        style={{ '--pick': `var(--${accent})` } as CSSProperties}
      >
        {/* On phones the preview stays in view while the settings scroll under it. */}
        <div className="contents lg:block lg:min-w-0">
          <div className="contents lg:sticky lg:top-24 lg:block">
            <div className="sticky top-16 z-10 -mx-5 -my-3 bg-canvas-raised px-5 py-3 [--stage:22svh] sm:-mx-7 sm:px-7 lg:static lg:m-0 lg:bg-transparent lg:p-0 lg:[--stage:26rem]">
              <FlipPreview photos={photos} look={look} size={pixels} accent={accent} />
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-6 max-lg:[&_:is(label,input,button)]:scroll-mt-[calc(22svh+12rem)] max-lg:[&_:is(label,input,button)]:scroll-mb-28">
          <GifFields
            look={look}
            onChange={onLook}
            pixels={pixels}
            frames={photos.length}
            accent={accent}
          />
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">
          {enough
            ? t('gif.summary', {
                frames: tn('gif.frames', order.length),
                pass: secondsText(length, locale),
              })
            : t('gif.twoEnough')}
        </p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={onSave}
          disabled={!enough || !ready}
          className="shrink-0"
        >
          {t('gif.button')}
        </Button>
      </div>
    </div>
  );
}
