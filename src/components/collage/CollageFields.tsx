import { motion } from 'framer-motion';
import { useId, useMemo, type CSSProperties } from 'react';
import { useI18n } from '../../i18n';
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
import { gapOf, PRINT_GAP, type CollageLook } from './collageLook';

const STYLE_IDS: readonly CollageStyle[] = ['flat', 'prints'];
const SIZE_IDS: readonly SizeId[] = ['screen', 'large', 'print'];
const TYPES: readonly SegmentOption<CollageType>[] = [
  { id: 'image/jpeg', label: 'JPG' },
  { id: 'image/png', label: 'PNG' },
];

const GROUNDS = [
  { id: 'white', value: '#ffffff' },
  { id: 'ink', value: '#16142b' },
  { id: 'sand', value: '#eadfca' },
  { id: 'sky', value: '#9bdcf0' },
] as const;

/** A share of the board's edge, with the page language's decimal mark. */
const percent = (value: number, locale: string) =>
  new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(value / 100);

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
  const { t } = useI18n();
  const name = useId();
  return (
    <fieldset className="min-w-0" style={{ '--pick': `var(--${accent})` } as CSSProperties}>
      <legend className="mb-2 text-sm font-semibold text-muted">{t('collage.shape')}</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {SHAPES.map((s) => {
          const on = s.id === value;
          const h = s.aspect >= 1 ? 26 / s.aspect : 26;
          const label = t(`collage.shapes.${s.id}`);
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
                aria-label={`${label} ${s.note}`}
              />
              <span aria-hidden="true" className="grid h-8 place-items-center">
                <span
                  className="block rounded-[3px] border-2 border-current"
                  style={{ height: h, width: h * s.aspect }}
                />
              </span>
              <span aria-hidden="true" className="mt-1 max-w-full truncate px-0.5 font-semibold">
                {label}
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
  const { t, locale } = useI18n();
  const gap = gapOf(look);
  const styles = useMemo<readonly SegmentOption<CollageStyle>[]>(
    () => STYLE_IDS.map((id) => ({ id, label: t(`collage.styles.${id}`) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const sizes = useMemo<readonly SegmentOption<SizeId>[]>(
    () => SIZE_IDS.map((id) => ({ id, label: t(`collage.sizes.${id}`) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  return (
    <>
      <Segmented
        legend={t('collage.style')}
        options={styles}
        value={look.style}
        onChange={(style) => onChange({ style })}
        accent={accent}
      />
      <ToneSlider
        id="collage-gap"
        label={t('collage.spacing')}
        value={gap}
        min={look.style === 'prints' ? PRINT_GAP : 0}
        max={60}
        step={2}
        accent={accent}
        shown={gap ? percent(gap / 10, locale) : t('collage.none')}
        ends={[
          look.style === 'prints' ? t('collage.close') : t('collage.touching'),
          t('collage.roomy'),
        ]}
        onChange={(gap) => onChange({ gap })}
      />
      {look.style === 'flat' ? (
        <ToneSlider
          id="collage-radius"
          label={t('collage.corners')}
          value={look.radius}
          min={0}
          max={120}
          step={4}
          accent={accent}
          shown={look.radius ? percent(look.radius / 10, locale) : t('collage.square')}
          ends={[t('collage.square'), t('collage.round')]}
          onChange={(radius) => onChange({ radius })}
        />
      ) : null}
      <Grounds value={look.ground} tones={tones} onChange={(ground) => onChange({ ground })} />
      <div className="grid gap-4 border-t border-line pt-6">
        <Segmented
          legend={t('collage.size')}
          options={sizes}
          value={look.size}
          onChange={(size) => onChange({ size })}
          accent={accent}
          hint={t('collage.sizeHint', { w: pixels.width, h: pixels.height })}
        />
        <Segmented
          legend={t('collage.saveAs')}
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
  const { t } = useI18n();
  const name = useId();
  const still = useStillMotion();
  const fromPhotos = [...new Set(tones)]
    .filter((tone) => !GROUNDS.some((g) => g.value === tone))
    .slice(0, 3)
    .map((tone, i) => ({ name: t('collage.grounds.fromPhotos', { n: i + 1 }), value: tone }));
  const options: { name: string; value: CollageGround }[] = [
    { name: t('collage.grounds.photo'), value: 'photo' },
    ...GROUNDS.map((g) => ({ name: t(`collage.grounds.${g.id}`), value: g.value })),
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
        {t('collage.background')} <span className="font-normal">({picked?.name ?? value})</span>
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
        <label title={t('collage.ownColour')} className={cell}>
          {picked ? null : ring}
          <input
            type="color"
            value={picked ? '#ff6b8b' : value}
            onChange={(e) => onChange(e.target.value)}
            className="sr-only"
            aria-label={t('collage.ownColour')}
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
