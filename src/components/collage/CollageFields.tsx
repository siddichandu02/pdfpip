import { motion } from 'framer-motion';
import { useId, type CSSProperties } from 'react';
import {
  SHAPES,
  type CollageGround,
  type CollageStyle,
  type CollageType,
  type ShapeId,
  type SizeId,
} from '../../lib/image/collage';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import { ToneSlider } from '../watermark/ToneSlider';

export interface CollageLook {
  shape: ShapeId;
  layout: string;
  gap: number;
  radius: number;
  style: CollageStyle;
  ground: CollageGround;
  size: SizeId;
  type: CollageType;
}

const STYLES: readonly SegmentOption<CollageStyle>[] = [
  { id: 'flat', label: 'Plain' },
  { id: 'prints', label: 'Printed photos' },
];
const SIZE_OPTIONS: readonly SegmentOption<SizeId>[] = [
  { id: 'screen', label: 'Screen' },
  { id: 'large', label: 'Large' },
  { id: 'print', label: 'Print' },
];
const TYPES: readonly SegmentOption<CollageType>[] = [
  { id: 'image/jpeg', label: 'JPG' },
  { id: 'image/png', label: 'PNG' },
];

const GROUNDS: readonly { name: string; value: CollageGround }[] = [
  { name: 'White', value: '#ffffff' },
  { name: 'Ink', value: '#16142b' },
  { name: 'Sand', value: '#eadfca' },
  { name: 'Sky', value: '#9bdcf0' },
];

/** The board's outline, drawn to its real proportions. */
export function ShapePicker({
  value,
  accent,
  onChange,
}: {
  value: ShapeId;
  accent: Accent;
  onChange: (id: ShapeId) => void;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0" style={{ '--pick': `var(--${accent})` } as CSSProperties}>
      <legend className="mb-2 text-sm font-semibold text-muted">Shape</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {SHAPES.map((s) => {
          const on = s.id === value;
          const h = s.aspect >= 1 ? 26 / s.aspect : 26;
          return (
            <label
              key={s.id}
              className={`flex min-w-0 cursor-pointer flex-col items-center rounded-xl border pt-2 pb-1.5 text-xs transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)] ${
                on
                  ? 'border-[var(--pick)] bg-[color-mix(in_srgb,var(--pick)_14%,transparent)] text-fg'
                  : 'border-line text-muted hover:border-line-strong hover:text-fg'
              }`}
            >
              <input
                type="radio"
                name={name}
                checked={on}
                onChange={() => onChange(s.id)}
                className="sr-only"
                aria-label={`${s.label} ${s.note}`}
              />
              <span aria-hidden="true" className="grid h-8 place-items-center">
                <span
                  className="block rounded-[3px] border-2 border-current"
                  style={{ height: h, width: h * s.aspect }}
                />
              </span>
              <span aria-hidden="true" className="mt-1 font-semibold">
                {s.label}
              </span>
              <span aria-hidden="true" className="tabular-nums">
                {s.note}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Spacing, corners, background and how it is saved. */
export function CollageFields({
  look,
  onChange,
  tones,
  pixels,
  accent,
}: {
  look: CollageLook;
  onChange: (patch: Partial<CollageLook>) => void;
  tones: readonly string[];
  pixels: { width: number; height: number };
  accent: Accent;
}) {
  return (
    <>
      <Segmented
        legend="Style"
        options={STYLES}
        value={look.style}
        onChange={(style) => onChange({ style })}
        accent={accent}
      />
      <ToneSlider
        id="collage-gap"
        label="Spacing"
        value={look.gap}
        min={0}
        max={60}
        step={2}
        accent={accent}
        shown={look.gap ? `${look.gap / 10}%` : 'None'}
        ends={['Touching', 'Roomy']}
        onChange={(gap) => onChange({ gap })}
      />
      {look.style === 'flat' ? (
        <ToneSlider
          id="collage-radius"
          label="Corners"
          value={look.radius}
          min={0}
          max={120}
          step={4}
          accent={accent}
          shown={look.radius ? `${look.radius / 10}%` : 'Square'}
          ends={['Square', 'Round']}
          onChange={(radius) => onChange({ radius })}
        />
      ) : null}
      <Grounds value={look.ground} tones={tones} onChange={(ground) => onChange({ ground })} />
      <div className="grid gap-4 border-t border-line pt-6">
        <Segmented
          legend="Size"
          options={SIZE_OPTIONS}
          value={look.size}
          onChange={(size) => onChange({ size })}
          accent={accent}
          hint={`${pixels.width} × ${pixels.height} pixels`}
        />
        <Segmented
          legend="Save as"
          options={TYPES}
          value={look.type}
          onChange={(type) => onChange({ type })}
          accent={accent}
        />
      </div>
    </>
  );
}

function Grounds({
  value,
  tones,
  onChange,
}: {
  value: CollageGround;
  tones: readonly string[];
  onChange: (ground: CollageGround) => void;
}) {
  const name = useId();
  const still = useStillMotion();
  const fromPhotos = [...new Set(tones)]
    .filter((t) => !GROUNDS.some((g) => g.value === t))
    .slice(0, 3)
    .map((t, i) => ({ name: `Colour ${i + 1} from your photos`, value: t }));
  const options = [
    { name: 'Blurred photo', value: 'photo' as CollageGround },
    ...GROUNDS,
    ...fromPhotos,
  ];
  const picked = options.find((o) => o.value === value);
  const ring = (
    <motion.span
      layoutId={still ? undefined : `${name}-ring`}
      className="absolute inset-0 rounded-full border-2 border-[var(--pick)]"
      transition={{ type: 'spring', stiffness: 520, damping: 32 }}
    />
  );
  const cell =
    'relative grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)]';
  const blur = `linear-gradient(120deg, ${[...tones.slice(0, 3), '#9580ff', '#4cc9f0'].slice(0, 3).join(', ')})`;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-semibold text-muted">
        Background <span className="font-normal">({picked?.name ?? value})</span>
      </legend>
      <div className="-ml-2 flex flex-wrap">
        {options.map((o) => (
          <label key={o.value} title={o.name} className={cell}>
            <input
              type="radio"
              name={name}
              checked={o === picked}
              onChange={() => onChange(o.value)}
              className="sr-only"
              aria-label={o.name}
            />
            {o === picked ? ring : null}
            <span
              className="size-7 rounded-full ring-1 ring-line-strong transition-transform hover:scale-110 motion-reduce:hover:scale-100"
              style={{ background: o.value === 'photo' ? blur : o.value }}
            />
          </label>
        ))}
        <label title="Your own colour" className={cell}>
          {picked ? null : ring}
          <input
            type="color"
            value={picked ? '#ff6b8b' : value}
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
