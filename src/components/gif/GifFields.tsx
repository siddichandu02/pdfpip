import { motion } from 'framer-motion';
import { useId, useMemo } from 'react';
import { useI18n } from '../../i18n';
import {
  MAX_DELAY,
  MIN_DELAY,
  framesPerSecond,
  secondsText,
  type GifFit,
  type GifLook,
  type GifLoop,
  type GifSizeId,
} from '../../lib/image/gif';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import { Switch } from '../ui/Switch';
import { ToneSlider } from '../watermark/ToneSlider';

const LOOPS = ['forever', 'three', 'once'] as const satisfies readonly GifLoop[];
const SIZES = ['small', 'medium', 'large'] as const satisfies readonly GifSizeId[];
const FITS = ['fit', 'fill'] as const satisfies readonly GifFit[];
const GROUNDS = [
  ['white', '#ffffff'],
  ['ink', '#16142b'],
  ['cream', '#fff3d6'],
  ['sky', '#9bdcf0'],
  ['blush', '#ffd6df'],
] as const;

/*
 * The speed slider moves in steps that feel even: small steps among the fast
 * speeds, bigger ones among the slow. Each stop is a delay in ms.
 */
const SPEEDS = [
  50, 60, 70, 80, 100, 120, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1500, 2000,
].filter((d) => d >= MIN_DELAY && d <= MAX_DELAY);
const stopOf = (delay: number) => {
  let best = 0;
  SPEEDS.forEach((d, i) => {
    if (Math.abs(d - delay) < Math.abs((SPEEDS[best] ?? 0) - delay)) best = i;
  });
  return best;
};

/** Speed, looping, size and how photos sit in the frame. */
export function GifFields({
  look,
  onChange,
  pixels,
  frames,
  accent,
}: {
  look: GifLook;
  onChange: (patch: Partial<GifLook>) => void;
  pixels: { width: number; height: number };
  /** How many photos; bouncing needs three. */
  frames: number;
  accent: Accent;
}) {
  const { t, tn, locale } = useI18n();
  const { loops, sizes, fits } = useMemo(
    () => ({
      loops: LOOPS.map((id): SegmentOption<GifLoop> => ({ id, label: t(`gif.loops.${id}`) })),
      sizes: SIZES.map((id): SegmentOption<GifSizeId> => ({ id, label: t(`gif.sizes.${id}`) })),
      fits: FITS.map((id): SegmentOption<GifFit> => ({ id, label: t(`gif.fits.${id}`) })),
    }),
    // t changes with the language; the options only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const fps = framesPerSecond(look.delay);
  return (
    <>
      <div>
        <ToneSlider
          id="gif-speed"
          label={t('gif.speed')}
          value={stopOf(look.delay)}
          min={0}
          max={SPEEDS.length - 1}
          step={1}
          accent={accent}
          shown={t('gif.perFrame', { time: secondsText(look.delay, locale) })}
          ends={[t('gif.fast'), t('gif.slow')]}
          onChange={(i) => onChange({ delay: SPEEDS[i] ?? look.delay })}
        />
        <p className="mt-1 text-xs text-muted">
          {fps === null
            ? t('gif.every', { time: secondsText(look.delay, locale) })
            : tn('gif.fps', fps)}
        </p>
      </div>
      <Segmented
        legend={t('gif.loop')}
        options={loops}
        value={look.loop}
        onChange={(loop) => onChange({ loop })}
        accent={accent}
        hint={t(`gif.loopHint.${look.loop}`)}
      />
      <Switch
        on={look.bounce && frames > 2}
        disabled={frames < 3}
        accent={accent}
        onChange={(bounce) => onChange({ bounce })}
        label={t('gif.bounce')}
        hint={frames < 3 ? t('gif.bounceNeeds') : t('gif.bounceHint')}
      />
      <Switch
        on={look.holdLast}
        accent={accent}
        onChange={(holdLast) => onChange({ holdLast })}
        label={t('gif.hold')}
        hint={t('gif.holdHint')}
      />
      <div className="grid gap-6 border-t border-line pt-6">
        <Segmented
          legend={t('gif.fit')}
          options={fits}
          value={look.fit}
          onChange={(fit) => onChange({ fit })}
          accent={accent}
          hint={t(`gif.fitHint.${look.fit}`)}
        />
        {look.fit === 'fit' ? (
          <Grounds value={look.ground} onChange={(ground) => onChange({ ground })} />
        ) : null}
        <Segmented
          legend={t('gif.size')}
          options={sizes}
          value={look.size}
          onChange={(size) => onChange({ size })}
          accent={accent}
          hint={t('gif.sizeHint', { w: pixels.width, h: pixels.height })}
        />
        <Switch
          on={look.smooth}
          accent={accent}
          onChange={(smooth) => onChange({ smooth })}
          label={t('gif.smooth')}
          hint={t('gif.smoothHint')}
        />
      </div>
    </>
  );
}

/** Background behind photos that do not fill the frame. */
function Grounds({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t, locale } = useI18n();
  const grounds = useMemo(
    () => GROUNDS.map(([key, color]) => ({ name: t(`gif.grounds.${key}`), value: color })),
    // t changes with the language; the names only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const name = useId();
  const still = useStillMotion();
  const picked = grounds.find((g) => g.value === value);
  const ring = (
    <motion.span
      layoutId={still ? undefined : `${name}-ring`}
      className="absolute inset-0 rounded-full border-2 border-[var(--pick)]"
      transition={{ type: 'spring', stiffness: 520, damping: 32 }}
    />
  );
  const cell =
    'relative grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)]';
  return (
    <fieldset className="-mt-2 min-w-0">
      <legend className="mb-1 text-sm font-semibold text-muted">
        {t('gif.background')} <span className="font-normal">({picked?.name ?? value})</span>
      </legend>
      <div className="-ml-2 flex flex-wrap">
        {grounds.map((g) => (
          <label key={g.value} title={g.name} className={cell}>
            <input
              type="radio"
              name={name}
              checked={g === picked}
              onChange={() => onChange(g.value)}
              className="sr-only"
              aria-label={g.name}
            />
            {g === picked ? ring : null}
            <span
              className="size-7 rounded-full ring-1 ring-line-strong transition-transform hover:scale-110 motion-reduce:hover:scale-100"
              style={{ background: g.value }}
            />
          </label>
        ))}
        <label title={t('gif.ownColour')} className={cell}>
          {picked ? null : ring}
          <input
            type="color"
            value={picked ? '#ffc857' : value}
            onChange={(e) => onChange(e.target.value)}
            className="sr-only"
            aria-label={t('gif.ownColour')}
          />
          <span
            className="grid size-7 place-items-center rounded-full ring-1 ring-line-strong"
            style={{
              background: picked
                ? 'conic-gradient(from 20deg, #ff6b8b, #ffc857, #3ddc97, #4cc9f0, #7c5cff, #ff6b8b)'
                : value,
            }}
          >
            {picked ? <span className="size-3 rounded-full bg-canvas-raised" /> : null}
          </span>
        </label>
      </div>
    </fieldset>
  );
}
