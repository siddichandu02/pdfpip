import { motion } from 'framer-motion';
import { useId, type CSSProperties } from 'react';
import {
  isHexColor,
  MAX_CORNERS,
  MAX_PADDING,
  type IconFit,
  type IconLook,
  type SiteInfo,
} from '../../lib/image/favicon';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import { ToneSlider } from '../watermark/ToneSlider';
import { GROUNDS, groundLabel, sameGround } from './iconLook';

const FITS: readonly SegmentOption<IconFit>[] = [
  { id: 'contain', label: 'Whole picture' },
  { id: 'cover', label: 'Fill the square' },
];

const pickCell =
  'relative cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)]';
const inputClass =
  'w-full rounded-xl border border-line-strong bg-canvas/60 px-3.5 py-2.5 text-fg placeholder:text-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)]';

function GroundPicker({
  value,
  onChange,
}: {
  value: IconLook['ground'];
  onChange: (ground: IconLook['ground']) => void;
}) {
  const name = useId();
  const still = useStillMotion();
  const picked = GROUNDS.find((o) => sameGround(o.ground, value));
  const custom = value.kind === 'solid' && !picked ? value.color : '#3ddc97';
  const ring = (
    <motion.span
      layoutId={still ? undefined : `${name}-ring`}
      className="absolute inset-0 rounded-xl border-2 border-[var(--pick)]"
      transition={{ type: 'spring', stiffness: 520, damping: 32 }}
    />
  );
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-muted">
        Background <span className="font-normal">({groundLabel(value)})</span>
      </legend>
      <div className="grid grid-cols-8 gap-1">
        {GROUNDS.map((o) => (
          <label key={o.name} title={o.name} className={`${pickCell} aspect-square rounded-xl`}>
            <input
              type="radio"
              name={name}
              checked={o === picked}
              onChange={() => onChange(o.ground)}
              className="sr-only"
              aria-label={o.name}
            />
            <span
              className={`absolute inset-1 rounded-lg ring-1 ring-line-strong ring-inset ${
                o.ground.kind === 'clear' ? 'shot-checker' : ''
              }`}
              style={o.ground.kind === 'solid' ? { background: o.ground.color } : undefined}
            />
            {o === picked ? ring : null}
          </label>
        ))}
        <label title="Your own colour" className={`${pickCell} aspect-square rounded-xl`}>
          <input
            type="color"
            value={custom}
            onChange={(e) => onChange({ kind: 'solid', color: e.target.value })}
            className="sr-only"
            aria-label="Your own background colour"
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
      {value.kind === 'clear' ? (
        <p className="mt-2 text-xs text-muted">
          iPhones and Android need a filled square, so those icons get white behind them.
        </p>
      ) : null}
    </fieldset>
  );
}

/** How the icon looks, then the site details that go in the manifest. */
export function IconFields({
  look,
  site,
  accent,
  soft,
  onLook,
  onSite,
}: {
  look: IconLook;
  site: SiteInfo;
  accent: Accent;
  /** Set when the picture is too small for the biggest icons to look sharp. */
  soft: string | null;
  onLook: (patch: Partial<IconLook>) => void;
  onSite: (patch: Partial<SiteInfo>) => void;
}) {
  const nameId = useId();
  const themeId = useId();
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <div className="flex flex-col gap-6" style={{ '--pick': `var(--${accent})` } as CSSProperties}>
      <div>
        <Segmented
          legend="Picture"
          options={FITS}
          value={look.fit}
          onChange={(fit) => onLook({ fit })}
          accent={accent}
          hint={
            look.fit === 'cover'
              ? 'Fills the square. The sides of a long picture are trimmed.'
              : 'Shows all of it. A long picture gets room above and below.'
          }
        />
        {soft ? (
          <p role="note" className="mt-2 text-xs font-semibold text-sunshine">
            {soft}
          </p>
        ) : null}
      </div>
      <GroundPicker value={look.ground} onChange={(ground) => onLook({ ground })} />
      <ToneSlider
        id="icon-padding"
        label="Padding"
        value={Math.round(look.padding * 100)}
        min={0}
        max={MAX_PADDING * 100}
        step={1}
        accent={accent}
        shown={look.padding ? pct(look.padding) : 'None'}
        ends={['Edge to edge', 'Lots of room']}
        onChange={(v) => onLook({ padding: v / 100 })}
      />
      <ToneSlider
        id="icon-corners"
        label="Corners"
        value={Math.round(look.corners * 100)}
        min={0}
        max={MAX_CORNERS * 100}
        step={1}
        accent={accent}
        shown={look.corners >= MAX_CORNERS ? 'Circle' : look.corners ? pct(look.corners) : 'Square'}
        ends={['Square', 'Circle']}
        onChange={(v) => onLook({ corners: v / 100 })}
      />
      <div className="grid gap-4 border-t border-line pt-6">
        <div>
          <label htmlFor={nameId} className="mb-1.5 block text-sm font-semibold text-muted">
            Site name
          </label>
          <input
            id={nameId}
            type="text"
            value={site.name}
            maxLength={60}
            placeholder="My site"
            onChange={(e) => onSite({ name: e.target.value })}
            className={inputClass}
          />
          <p className="mt-1.5 text-xs text-muted">Shown under the icon on a home screen.</p>
        </div>
        <div>
          <label htmlFor={themeId} className="mb-1.5 block text-sm font-semibold text-muted">
            Browser bar colour on phones
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={isHexColor(site.themeColor) ? site.themeColor : '#ffffff'}
              onChange={(e) => onSite({ themeColor: e.target.value })}
              aria-label="Pick the browser bar colour"
              className="h-11 w-12 shrink-0 cursor-pointer rounded-xl border border-line-strong bg-canvas/60 p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)]"
            />
            <input
              id={themeId}
              type="text"
              value={site.themeColor}
              maxLength={7}
              spellCheck={false}
              onChange={(e) => onSite({ themeColor: e.target.value.trim() })}
              aria-invalid={!isHexColor(site.themeColor)}
              className={`${inputClass} font-semibold tabular-nums`}
            />
          </div>
          {isHexColor(site.themeColor) ? null : (
            <p role="alert" className="mt-1.5 text-xs font-semibold">
              Type a colour like #4cc9f0.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
