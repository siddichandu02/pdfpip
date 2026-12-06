import { motion } from 'framer-motion';
import { useId } from 'react';
import {
  MAX_DELAY,
  MIN_DELAY,
  rateText,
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

const LOOPS: readonly SegmentOption<GifLoop>[] = [
  { id: 'forever', label: 'Forever' },
  { id: 'three', label: '3 times' },
  { id: 'once', label: 'Once' },
];
const SIZES: readonly SegmentOption<GifSizeId>[] = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
];
const FITS: readonly SegmentOption<GifFit>[] = [
  { id: 'fit', label: 'Whole photo' },
  { id: 'fill', label: 'Fill the frame' },
];
const GROUNDS = [
  { name: 'White', value: '#ffffff' },
  { name: 'Ink', value: '#16142b' },
  { name: 'Cream', value: '#fff3d6' },
  { name: 'Sky', value: '#9bdcf0' },
  { name: 'Blush', value: '#ffd6df' },
];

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
  return (
    <>
      <div>
        <ToneSlider
          id="gif-speed"
          label="Speed"
          value={stopOf(look.delay)}
          min={0}
          max={SPEEDS.length - 1}
          step={1}
          accent={accent}
          shown={`${secondsText(look.delay)} a frame`}
          ends={['Fast', 'Slow']}
          onChange={(i) => onChange({ delay: SPEEDS[i] ?? look.delay })}
        />
        <p className="mt-1 text-xs text-muted">{rateText(look.delay)}</p>
      </div>
      <Segmented
        legend="Play"
        options={LOOPS}
        value={look.loop}
        onChange={(loop) => onChange({ loop })}
        accent={accent}
        hint={
          look.loop === 'forever'
            ? 'Starts over without stopping, like most GIFs.'
            : look.loop === 'three'
              ? 'Plays three times, then stops on the last frame.'
              : 'Plays once, then stops on the last frame.'
        }
      />
      <Switch
        on={look.bounce && frames > 2}
        disabled={frames < 3}
        accent={accent}
        onChange={(bounce) => onChange({ bounce })}
        label="Play forward, then back"
        hint={
          frames < 3
            ? 'Needs three photos or more.'
            : 'Runs back to the start, so the loop has no jump.'
        }
      />
      <Switch
        on={look.holdLast}
        accent={accent}
        onChange={(holdLast) => onChange({ holdLast })}
        label="Pause on the last photo"
        hint="Shows it three times as long before starting over."
      />
      <div className="grid gap-6 border-t border-line pt-6">
        <Segmented
          legend="Photos in the frame"
          options={FITS}
          value={look.fit}
          onChange={(fit) => onChange({ fit })}
          accent={accent}
          hint={
            look.fit === 'fit'
              ? 'Every photo shows whole. The GIF takes the first photo’s shape.'
              : 'Photos are cropped to the first photo’s shape.'
          }
        />
        {look.fit === 'fit' ? (
          <Grounds value={look.ground} onChange={(ground) => onChange({ ground })} />
        ) : null}
        <Segmented
          legend="Size"
          options={SIZES}
          value={look.size}
          onChange={(size) => onChange({ size })}
          accent={accent}
          hint={`${pixels.width} × ${pixels.height} pixels. Smaller GIFs share and load faster.`}
        />
        <Switch
          on={look.smooth}
          accent={accent}
          onChange={(smooth) => onChange({ smooth })}
          label="Smooth colours"
          hint="A GIF holds 256 colours per frame. This adds a fine grain so skies and skin do not show bands."
        />
      </div>
    </>
  );
}

/** Background behind photos that do not fill the frame. */
function Grounds({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const name = useId();
  const still = useStillMotion();
  const picked = GROUNDS.find((g) => g.value === value);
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
        Background <span className="font-normal">({picked?.name ?? value})</span>
      </legend>
      <div className="-ml-2 flex flex-wrap">
        {GROUNDS.map((g) => (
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
        <label title="Your own colour" className={cell}>
          {picked ? null : ring}
          <input
            type="color"
            value={picked ? '#ffc857' : value}
            onChange={(e) => onChange(e.target.value)}
            className="sr-only"
            aria-label="Your own colour"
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
