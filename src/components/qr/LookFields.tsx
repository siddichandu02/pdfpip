import { motion } from 'framer-motion';
import { useId, useRef, type CSSProperties } from 'react';
import { colorProblem, type QrLook, type QrShape } from '../../lib/qr/picture';
import { useStillMotion } from '../../useStillMotion';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import type { PngSize } from './drawQr';
import { LOGO_ACCEPT, type QrLogo } from './logo';

const glyph = (path: string) => (
  <svg viewBox="0 0 12 12" className="size-4" fill="currentColor" aria-hidden="true">
    <path d={path} />
  </svg>
);

const dot = (x: number, y: number) => `M${x} ${y + 1.7}a1.7 1.7 0 1 1 3.4 0a1.7 1.7 0 1 1-3.4 0z`;

const SHAPES: readonly SegmentOption<QrShape>[] = [
  { id: 'blocks', label: 'Blocks', icon: glyph('M0 0h4v4h4v4h4v4H8V8H4V4H0z') },
  {
    id: 'soft',
    label: 'Soft',
    icon: glyph(
      'M2 0h2a2 2 0 0 1 2 2v2h4a2 2 0 0 1 2 2v4a2 2 0 0 1-4 0V8H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2z',
    ),
  },
  {
    id: 'dots',
    label: 'Dots',
    icon: glyph(
      dot(0, 0) + dot(4.3, 0) + dot(4.3, 4.3) + dot(8.6, 4.3) + dot(0, 8.6) + dot(8.6, 8.6),
    ),
  },
];

const SIZES: readonly SegmentOption<`${PngSize}`>[] = [
  { id: '512', label: '512 px' },
  { id: '1024', label: '1024 px' },
  { id: '2048', label: '2048 px' },
];

interface Swatch {
  name: string;
  value: string;
}

const INKS: readonly Swatch[] = [
  { name: 'Ink', value: '#16142b' },
  { name: 'Violet', value: '#5330d6' },
  { name: 'Berry', value: '#b3234a' },
  { name: 'Forest', value: '#0b6b47' },
  { name: 'Ocean', value: '#0b5a86' },
];
const PAPERS: readonly Swatch[] = [
  { name: 'White', value: '#ffffff' },
  { name: 'Butter', value: '#fff3cf' },
  { name: 'Lilac', value: '#ece6ff' },
  { name: 'Mint', value: '#dcf8ea' },
  { name: 'Blush', value: '#ffe4ea' },
];

function Swatches({
  legend,
  list,
  value,
  onChange,
}: {
  legend: string;
  list: readonly Swatch[];
  value: string;
  onChange: (color: string) => void;
}) {
  const name = useId();
  const still = useStillMotion();
  const picked = list.find((s) => s.value === value);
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
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-semibold text-muted">
        {legend} <span className="font-normal">({picked?.name ?? value})</span>
      </legend>
      <div className="-ml-2 flex flex-wrap">
        {list.map((s) => (
          <label key={s.value} title={s.name} className={cell}>
            <input
              type="radio"
              name={name}
              checked={s === picked}
              onChange={() => onChange(s.value)}
              className="sr-only"
              aria-label={s.name}
            />
            {s === picked ? ring : null}
            <span
              className="size-7 rounded-full ring-1 ring-line-strong transition-transform hover:scale-110 motion-reduce:hover:scale-100"
              style={{ background: s.value }}
            />
          </label>
        ))}
        <label title="Your own colour" className={cell}>
          {picked ? null : ring}
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="sr-only"
            aria-label={`${legend}: your own colour`}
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

/** How the code looks: shape, colours, logo and the size of the PNG. */
export function LookFields({
  look,
  onLookChange,
  logo,
  logoProblem,
  onPickLogo,
  onRemoveLogo,
  size,
  onSizeChange,
  accent,
}: {
  look: QrLook;
  onLookChange: (look: QrLook) => void;
  logo: QrLogo | null;
  logoProblem: string | null;
  onPickLogo: (file: File) => void;
  onRemoveLogo: () => void;
  size: PngSize;
  onSizeChange: (size: PngSize) => void;
  accent: Accent;
}) {
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const hintId = useId();
  const set = (patch: Partial<QrLook>) => onLookChange({ ...look, ...patch });
  const warning = colorProblem(look);

  return (
    <div
      className="flex min-w-0 flex-col gap-6"
      style={{ '--pick': `var(--${accent})` } as CSSProperties}
    >
      <Segmented
        legend="Shape"
        options={SHAPES}
        value={look.shape}
        onChange={(shape) => set({ shape })}
        accent={accent}
      />

      <div className="flex flex-col gap-4">
        <Swatches
          legend="Code colour"
          list={INKS}
          value={look.ink}
          onChange={(ink) => set({ ink })}
        />
        <Swatches
          legend="Background"
          list={PAPERS}
          value={look.paper}
          onChange={(paper) => set({ paper })}
        />
        <div role="status" className="empty:-mt-4">
          {warning ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <p className="min-w-0 flex-1 basis-52 text-coral">{warning}</p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => set({ ink: look.paper, paper: look.ink })}
              >
                Swap colours
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-muted">Logo in the middle</p>
        <div className="flex min-w-0 items-center gap-4">
          <div
            className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-line-strong bg-[repeating-conic-gradient(var(--line)_0_25%,transparent_0_50%)] bg-[length:14px_14px]"
            aria-hidden="true"
          >
            {logo ? (
              <img src={logo.dataUrl} alt="" className="max-h-full max-w-full object-contain" />
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="size-6 text-muted"
                fill="none"
                stroke="currentColor"
              >
                <path d="M12 6v12M6 12h12" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap gap-2">
              <Button
                ref={choose}
                variant="ghost"
                size="sm"
                onClick={() => input.current?.click()}
                aria-describedby={hintId}
              >
                {logo ? 'Change logo' : 'Add a logo'}
              </Button>
              {logo ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onRemoveLogo();
                    choose.current?.focus();
                  }}
                >
                  Remove logo
                </Button>
              ) : null}
            </div>
            <p
              id={hintId}
              role={logoProblem ? 'alert' : undefined}
              className={`mt-1.5 text-sm ${logoProblem ? 'break-words text-coral' : 'truncate text-muted'}`}
              title={logo?.name}
            >
              {logoProblem ?? logo?.name ?? 'PNG, JPG or WebP'}
            </p>
          </div>
        </div>
        <input
          ref={input}
          type="file"
          accept={LOGO_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="qr-logo-input"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPickLogo(f);
            e.target.value = '';
          }}
        />
      </div>

      <Segmented
        legend="PNG size"
        options={SIZES}
        value={`${size}`}
        onChange={(s) => onSizeChange(Number(s) as PngSize)}
        accent={accent}
        hint="You also get an SVG, which stays sharp at any size."
      />
    </div>
  );
}
