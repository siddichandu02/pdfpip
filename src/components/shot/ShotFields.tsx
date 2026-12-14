import { motion } from 'framer-motion';
import { useId, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import {
  MAX_PADDING,
  MAX_RADIUS,
  MESHES,
  SHOT_SHAPES,
  type FrameKind,
  type MeshId,
  type ShotGround,
  type ShotLook,
} from '../../lib/image/beautify';
import { useStillMotion } from '../../useStillMotion';
import type { BeautifyType } from '../../workers/beautify-protocol';
import type { Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import { ToneSlider } from '../watermark/ToneSlider';
import { groundName, type ShotSave } from './shotLook';

const FRAMES: readonly FrameKind[] = ['none', 'browser', 'browser-dark', 'phone'];
const SOLIDS = [
  { id: 'white', color: '#ffffff' },
  { id: 'paper', color: '#f3f0ff' },
  { id: 'ink', color: '#0b0b1a' },
  { id: 'violet', color: '#7c5cff' },
] as const;
const TYPES: readonly SegmentOption<BeautifyType>[] = [
  { id: 'image/png', label: 'PNG' },
  { id: 'image/jpeg', label: 'JPG' },
];

/** The CSS twin of a mesh background, for its swatch. */
function meshCss(id: MeshId) {
  const m = MESHES[id];
  return [
    ...m.blobs.map(
      ([c, x, y]) => `radial-gradient(circle at ${x * 100}% ${y * 100}%, ${c} 0, ${c}00 78%)`,
    ),
    m.base,
  ].join(', ');
}

const pickCell =
  'relative cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)]';

/** A small drawing of each frame, at the screenshot's own proportions. */
function FrameDrawing({ kind, aspect }: { kind: FrameKind; aspect: number }) {
  const tall = aspect < 1;
  const h = tall ? 34 : Math.max(16, 40 / aspect);
  const w = tall ? Math.max(14, 34 * aspect) : 40;
  const bar = kind.startsWith('browser') ? 6 : 0;
  const pad = kind === 'phone' ? 3 : 0;
  return (
    <svg
      width={w + pad * 2 + 2}
      height={h + bar + pad * 2 + 2}
      aria-hidden="true"
      className="overflow-visible"
    >
      <g transform="translate(1 1)">
        {kind === 'phone' ? (
          <rect width={w + pad * 2} height={h + pad * 2} rx={6} fill="#15131f" />
        ) : null}
        {bar ? (
          <>
            <rect
              width={w}
              height={h + bar}
              rx={3}
              fill={kind === 'browser-dark' ? '#1e1b33' : '#eceaf5'}
            />
            {['#ff6b8b', '#ffc857', '#3ddc97'].map((c, i) => (
              <circle key={c} cx={4 + i * 3.6} cy={3} r={1.1} fill={c} />
            ))}
          </>
        ) : null}
        <rect
          x={pad}
          y={pad + bar}
          width={w}
          height={h}
          rx={kind === 'phone' ? 4 : bar ? 0 : 3}
          className="fill-current opacity-35"
        />
        <path
          d={`M${pad + 4} ${pad + bar + 5} h${w * 0.45} M${pad + 4} ${pad + bar + 9} h${w * 0.3}`}
          stroke="currentColor"
          strokeWidth={1.4}
          strokeLinecap="round"
          opacity={0.7}
        />
      </g>
    </svg>
  );
}

export function FramePicker({
  value,
  aspect,
  onChange,
}: {
  value: FrameKind;
  aspect: number;
  onChange: (frame: FrameKind) => void;
}) {
  const name = useId();
  const { t } = useI18n();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-muted">{t('shot.frame')}</legend>
      <div className="grid grid-cols-4 gap-1.5">
        {FRAMES.map((kind) => {
          const on = kind === value;
          return (
            <label
              key={kind}
              title={t(`shot.frameName.${kind}`)}
              className={`${pickCell} flex min-w-0 flex-col items-center justify-end gap-1.5 rounded-xl border px-1 pt-2.5 pb-1.5 text-xs transition-colors ${
                on
                  ? 'border-[var(--pick)] bg-[color-mix(in_srgb,var(--pick)_14%,transparent)] text-fg'
                  : 'border-line text-muted hover:border-line-strong hover:text-fg'
              }`}
            >
              <input
                type="radio"
                name={name}
                checked={on}
                onChange={() => onChange(kind)}
                className="sr-only"
                aria-label={t(`shot.frameName.${kind}`)}
              />
              <span className="grid h-12 place-items-center">
                <FrameDrawing kind={kind} aspect={aspect} />
              </span>
              <span aria-hidden="true" className="font-semibold">
                {t(`shot.frameShort.${kind}`)}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function same(a: ShotGround, b: ShotGround) {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'mesh' && b.kind === 'mesh') return a.id === b.id;
  if (a.kind === 'solid' && b.kind === 'solid')
    return a.color.toLowerCase() === b.color.toLowerCase();
  return true;
}

export function GroundPicker({
  value,
  blurUrl,
  onChange,
}: {
  value: ShotGround;
  /** A tiny copy of the screenshot, for the "blurred" swatch. */
  blurUrl: string | null;
  onChange: (ground: ShotGround) => void;
}) {
  const name = useId();
  const still = useStillMotion();
  const i18n = useI18n();
  const { t } = i18n;
  const options: { name: string; ground: ShotGround; swatch: ReactNode }[] = [
    ...(Object.keys(MESHES) as MeshId[]).map((id) => ({
      name: t(`shot.mesh.${id}`),
      ground: { kind: 'mesh', id } as ShotGround,
      swatch: <span className="absolute inset-1 rounded-lg" style={{ background: meshCss(id) }} />,
    })),
    {
      name: t('shot.blur'),
      ground: { kind: 'blur' },
      swatch: (
        <span className="absolute inset-1 overflow-hidden rounded-lg bg-line-strong">
          {blurUrl ? (
            <img src={blurUrl} alt="" className="size-full scale-150 object-cover blur-[3px]" />
          ) : null}
        </span>
      ),
    },
    ...SOLIDS.map((s) => ({
      name: t(`shot.solid.${s.id}`),
      ground: { kind: 'solid', color: s.color } as ShotGround,
      swatch: (
        <span
          className="absolute inset-1 rounded-lg ring-1 ring-line-strong ring-inset"
          style={{ background: s.color }}
        />
      ),
    })),
    {
      name: t('shot.clear'),
      ground: { kind: 'clear' },
      swatch: (
        <span className="shot-checker absolute inset-1 rounded-lg ring-1 ring-line-strong ring-inset" />
      ),
    },
  ];
  const picked = options.find((o) => same(o.ground, value));
  const ring = (
    <motion.span
      layoutId={still ? undefined : `${name}-ring`}
      className="absolute inset-0 rounded-xl border-2 border-[var(--pick)]"
      transition={{ type: 'spring', stiffness: 520, damping: 32 }}
    />
  );
  const custom = value.kind === 'solid' && !picked ? value.color : '#ff6b8b';
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-muted">
        {t('shot.background')}{' '}
        <span className="font-normal">({picked?.name ?? groundName({ ground: value }, i18n)})</span>
      </legend>
      <div className="grid grid-cols-6 gap-1">
        {options.map((o) => (
          <label key={o.name} title={o.name} className={`${pickCell} aspect-square rounded-xl`}>
            <input
              type="radio"
              name={name}
              checked={o === picked}
              onChange={() => onChange(o.ground)}
              className="sr-only"
              aria-label={o.name}
            />
            {o.swatch}
            {o === picked ? ring : null}
          </label>
        ))}
        <label title={t('shot.ownColour')} className={`${pickCell} aspect-square rounded-xl`}>
          <input
            type="color"
            value={custom}
            onChange={(e) => onChange({ kind: 'solid', color: e.target.value })}
            className="sr-only"
            aria-label={t('shot.ownColour')}
          />
          <span
            className="absolute inset-1 grid place-items-center rounded-lg"
            style={{
              background: picked
                ? 'conic-gradient(from 20deg, #ff6b8b, #ffc857, #3ddc97, #4cc9f0, #7c5cff, #ff6b8b)'
                : custom,
            }}
          >
            {picked ? <span className="size-3 rounded-full bg-canvas-raised" /> : null}
          </span>
          {picked ? null : ring}
        </label>
      </div>
    </fieldset>
  );
}

function ShapePicker({
  value,
  onChange,
}: {
  value: ShotLook['shape'];
  onChange: (shape: ShotLook['shape']) => void;
}) {
  const name = useId();
  const { t } = useI18n();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-muted">{t('shot.shape')}</legend>
      <div className="grid grid-cols-4 gap-1.5">
        {SHOT_SHAPES.map((s) => {
          const on = s.id === value;
          const h = s.aspect >= 1 ? 22 / s.aspect : 22;
          const w = s.aspect ? h * s.aspect : 22;
          const label = t(`shot.shapeName.${s.id}`);
          const note = s.aspect ? s.note : t('shot.snug');
          return (
            <label
              key={s.id}
              className={`${pickCell} flex min-w-0 flex-col items-center rounded-xl border pt-2 pb-1.5 text-xs transition-colors ${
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
                aria-label={s.aspect ? `${label} ${note}` : t('shot.fitSnug')}
              />
              <span aria-hidden="true" className="grid h-7 place-items-center">
                <span
                  className={`block rounded-[3px] border-2 border-current ${s.aspect ? '' : 'border-dashed'}`}
                  style={{ height: h, width: w }}
                />
              </span>
              <span aria-hidden="true" className="mt-1 font-semibold">
                {label}
              </span>
              <span aria-hidden="true">{note}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Every setting under the preview's frame and background pickers. */
export function ShotFields({
  look,
  save,
  aspect,
  blurUrl,
  pixels,
  accent,
  onLook,
  onSave,
}: {
  look: ShotLook;
  save: ShotSave;
  aspect: number;
  blurUrl: string | null;
  pixels: { width: number; height: number };
  accent: Accent;
  onLook: (patch: Partial<ShotLook>) => void;
  onSave: (patch: Partial<ShotSave>) => void;
}) {
  const addressId = useId();
  const { t } = useI18n();
  const scales: readonly SegmentOption<'1' | '2'>[] = [
    { id: '1', label: t('shot.actual') },
    { id: '2', label: t('shot.double') },
  ];
  const clear = look.ground.kind === 'clear';
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <div className="flex flex-col gap-6" style={{ '--pick': `var(--${accent})` } as CSSProperties}>
      <FramePicker value={look.frame} aspect={aspect} onChange={(frame) => onLook({ frame })} />
      {look.frame === 'browser' || look.frame === 'browser-dark' ? (
        <div>
          <label htmlFor={addressId} className="mb-1.5 block text-sm font-semibold text-muted">
            {t('shot.address')} <span className="font-normal">{t('shot.optional')}</span>
          </label>
          <input
            id={addressId}
            type="text"
            value={look.address}
            maxLength={120}
            spellCheck={false}
            placeholder={t('shot.addressHint')}
            onChange={(e) => onLook({ address: e.target.value })}
            className="w-full rounded-xl border border-line-strong bg-canvas/60 px-3.5 py-2.5 text-fg placeholder:text-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)]"
          />
        </div>
      ) : null}
      <GroundPicker
        value={look.ground}
        blurUrl={blurUrl}
        onChange={(ground) => onLook({ ground })}
      />
      <ToneSlider
        id="shot-padding"
        label={t('shot.padding')}
        value={Math.round(look.padding * 100)}
        min={0}
        max={MAX_PADDING * 100}
        step={1}
        accent={accent}
        shown={look.padding ? pct(look.padding) : t('shot.none')}
        ends={[t('shot.edgeToEdge'), t('shot.lotsOfRoom')]}
        onChange={(v) => onLook({ padding: v / 100 })}
      />
      <ToneSlider
        id="shot-radius"
        label={t('shot.corners')}
        value={Math.round(look.radius * 1000)}
        min={0}
        max={MAX_RADIUS * 1000}
        step={5}
        accent={accent}
        shown={
          look.radius ? `${(look.radius * 100).toFixed(1).replace(/\.0$/, '')}%` : t('shot.square')
        }
        ends={[t('shot.square'), t('shot.round')]}
        onChange={(v) => onLook({ radius: v / 1000 })}
      />
      <ToneSlider
        id="shot-shadow"
        label={t('shot.shadow')}
        value={Math.round(look.shadow * 100)}
        min={0}
        max={100}
        step={5}
        accent={accent}
        shown={look.shadow ? pct(look.shadow) : t('shot.none')}
        ends={[t('shot.flat'), t('shot.floating')]}
        onChange={(v) => onLook({ shadow: v / 100 })}
      />
      <ShapePicker value={look.shape} onChange={(shape) => onLook({ shape })} />
      <div className="grid gap-4 border-t border-line pt-6">
        <Segmented
          legend={t('shot.size')}
          options={scales}
          value={String(save.scale) as '1' | '2'}
          onChange={(v) => onSave({ scale: v === '2' ? 2 : 1 })}
          accent={accent}
          hint={t('shot.pixels', { width: String(pixels.width), height: String(pixels.height) })}
        />
        <Segmented
          legend={t('shot.saveAs')}
          options={TYPES}
          value={clear ? 'image/png' : save.type}
          onChange={(type) => onSave({ type })}
          accent={accent}
          disabled={clear}
          hint={clear ? t('shot.clearNeedsPng') : undefined}
        />
      </div>
    </div>
  );
}
