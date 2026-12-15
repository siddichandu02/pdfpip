import { motion } from 'framer-motion';
import { useId, useRef, type CSSProperties, type ReactNode } from 'react';
import {
  MAX_MARK_TEXT,
  type PhotoMark,
  type PhotoMarkEdge,
  type PhotoMarkFont,
  type PhotoMarkKind,
  type PhotoMarkLayout,
  type PhotoMarkLook,
  type Spot,
} from '../../lib/image/photo-mark';
import { useI18n, type Locale } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import { Button } from '../ui';
import { accentText, type Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import { AngleDial } from '../watermark/AngleDial';
import { ToneSlider } from '../watermark/ToneSlider';
import { MARK_FONTS } from './fonts';
import { LOGO_ACCEPT, type MarkLogo } from './markArt';

const EDGE_IDS: readonly PhotoMarkEdge[] = ['none', 'shadow', 'outline'];
const FONTS = Object.keys(MARK_FONTS) as PhotoMarkFont[];

const INKS = [
  { id: 'auto', value: 'auto' },
  { id: 'white', value: '#ffffff' },
  { id: 'ink', value: '#16142b' },
  { id: 'yellow', value: '#ffc857' },
  { id: 'coral', value: '#ff6b8b' },
  { id: 'violet', value: '#7c5cff' },
] as const;

/**
 * Ready-made words in each language. The mark's fonts have no Devanagari
 * letters, so Hindi keeps the English words they can draw.
 */
const QUICK_WORDS: Record<Locale, readonly string[]> = {
  en: ['PROOF', 'SAMPLE', 'DO NOT COPY'],
  es: ['PRUEBA', 'MUESTRA', 'NO COPIAR'],
  hi: ['PROOF', 'SAMPLE', 'DO NOT COPY'],
};

export interface MarkFieldsProps {
  mark: PhotoMark;
  onChange: (mark: PhotoMark) => void;
  logo: MarkLogo | null;
  logoProblem: string | null;
  onPickLogo: (file: File) => void;
  dropWhite: boolean;
  onDropWhite: (on: boolean) => void;
  accent: Accent;
}

/** What the mark says, how it looks and where it goes. */
export function MarkFields({
  mark,
  onChange,
  logo,
  logoProblem,
  onPickLogo,
  dropWhite,
  onDropWhite,
  accent,
}: MarkFieldsProps) {
  const { t } = useI18n();
  const kinds: readonly SegmentOption<PhotoMarkKind>[] = [
    { id: 'text', label: t('imageMark.words') },
    { id: 'logo', label: t('imageMark.logo') },
  ];
  const layouts: readonly SegmentOption<PhotoMarkLayout>[] = [
    { id: 'one', label: t('imageMark.one') },
    { id: 'tiled', label: t('imageMark.tiled') },
  ];
  const edges: readonly SegmentOption<PhotoMarkEdge>[] = EDGE_IDS.map((id) => ({
    id,
    label: t(`imageMark.edges.${id}`),
  }));
  const set = (patch: Partial<PhotoMark>) => onChange({ ...mark, ...patch });
  const look = mark.looks[mark.layout];
  const setLook = (patch: Partial<PhotoMarkLook>) =>
    set({ looks: { ...mark.looks, [mark.layout]: { ...look, ...patch } } });

  return (
    <div
      className="flex min-w-0 flex-col gap-6"
      style={{ '--pick': `var(--${accent})` } as CSSProperties}
    >
      <Segmented
        legend={t('imageMark.kind')}
        options={kinds}
        value={mark.kind}
        onChange={(kind) => set({ kind })}
        accent={accent}
      />

      {mark.kind === 'text' ? (
        <>
          <Words value={mark.text} accent={accent} onChange={(text) => set({ text })} />
          <Fonts value={mark.font} onChange={(font) => set({ font })} />
          <Inks value={mark.ink} onChange={(ink) => set({ ink })} />
          <Segmented
            legend={t('imageMark.edge')}
            options={edges}
            value={mark.edge}
            onChange={(edge) => set({ edge })}
            accent={accent}
          />
        </>
      ) : (
        <Logo
          logo={logo}
          problem={logoProblem}
          onPick={onPickLogo}
          dropWhite={dropWhite}
          onDropWhite={onDropWhite}
        />
      )}

      <div className="flex flex-col gap-4">
        <Segmented
          legend={t('imageMark.layout')}
          options={layouts}
          value={mark.layout}
          onChange={(layout) => set({ layout })}
          accent={accent}
        />
        {mark.layout === 'one' ? (
          <Spots value={mark.spot} onChange={(spot) => set({ spot })} />
        ) : null}
      </div>

      <ToneSlider
        id="photo-mark-size"
        label={t('imageMark.size')}
        value={Math.round(look.scale * 100)}
        min={5}
        max={100}
        step={1}
        accent={accent}
        shown={t('imageMark.sizeShown', { percent: Math.round(look.scale * 100) })}
        ends={[t('imageMark.small'), t('imageMark.wide')]}
        onChange={(v) => setLook({ scale: v / 100 })}
      />
      <ToneSlider
        id="photo-mark-opacity"
        label={t('imageMark.strength')}
        value={Math.round(look.opacity * 100)}
        min={5}
        max={100}
        step={5}
        accent={accent}
        shown={`${Math.round(look.opacity * 100)}%`}
        ends={[t('imageMark.faint'), t('imageMark.solid')]}
        onChange={(v) => setLook({ opacity: v / 100 })}
      />
      <AngleDial value={look.angle} accent={accent} onChange={(angle) => setLook({ angle })} />
    </div>
  );
}

function Words({
  value,
  accent,
  onChange,
}: {
  value: string;
  accent: Accent;
  onChange: (text: string) => void;
}) {
  const { t, locale } = useI18n();
  const id = useId();
  const year = new Date().getFullYear();
  const quick = [`© ${year}`, ...QUICK_WORDS[locale]];
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-muted">
        {t('imageMark.words')}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={MAX_MARK_TEXT}
        spellCheck={false}
        autoComplete="off"
        placeholder={t('imageMark.placeholder')}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-line bg-canvas/60 px-4 py-3 font-display text-lg font-bold transition-colors outline-none focus-visible:border-[var(--pick)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)]"
      />
      <div
        className="mt-3 flex flex-wrap gap-1.5"
        role="group"
        aria-label={t('imageMark.quickWords')}
      >
        {quick.map((w) => (
          <button
            key={w}
            type="button"
            aria-pressed={value === w}
            onClick={() => onChange(w)}
            className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-[border-color,color,scale] active:scale-95 motion-reduce:active:scale-100 ${
              value === w
                ? `border-[var(--pick)] ${accentText[accent]}`
                : 'border-line text-muted hover:border-line-strong hover:text-fg'
            }`}
          >
            {w}
          </button>
        ))}
      </div>
    </div>
  );
}

function Fonts({
  value,
  onChange,
}: {
  value: PhotoMarkFont;
  onChange: (font: PhotoMarkFont) => void;
}) {
  const { t } = useI18n();
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-muted">{t('imageMark.font')}</legend>
      <div className="grid grid-cols-3 gap-2">
        {FONTS.map((id) => {
          const f = MARK_FONTS[id];
          const on = id === value;
          return (
            <label
              key={id}
              className={`flex min-w-0 cursor-pointer flex-col items-center rounded-xl border px-1 pt-2 pb-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)] ${
                on
                  ? 'border-[var(--pick)] bg-[color-mix(in_srgb,var(--pick)_14%,transparent)] text-fg'
                  : 'border-line text-muted hover:border-line-strong hover:text-fg'
              }`}
            >
              <input
                type="radio"
                name={name}
                checked={on}
                onChange={() => onChange(id)}
                className="sr-only"
                aria-label={t(`imageMark.fonts.${id}`)}
              />
              <span
                aria-hidden="true"
                className="text-2xl leading-9"
                style={{ fontFamily: f.family, fontWeight: f.weight }}
              >
                Aa
              </span>
              <span aria-hidden="true" className="text-xs font-semibold">
                {t(`imageMark.fonts.${id}`)}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Inks({ value, onChange }: { value: string; onChange: (ink: string) => void }) {
  const { t } = useI18n();
  const name = useId();
  const still = useStillMotion();
  const picked = INKS.find((s) => s.value === value);
  const ring = (
    <motion.span
      layoutId={still ? undefined : `${name}-ring`}
      className="absolute inset-0 rounded-full border-2 border-[var(--pick)]"
      transition={{ type: 'spring', stiffness: 520, damping: 32 }}
    />
  );
  const cell =
    'relative grid size-10 cursor-pointer sm:size-11 place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)]';
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-semibold text-muted">
        {t('imageMark.colour')}{' '}
        <span className="font-normal">({picked ? t(`imageMark.inks.${picked.id}`) : value})</span>
      </legend>
      <div className="-ml-2 flex flex-wrap">
        {INKS.map((s) => (
          <label key={s.value} title={t(`imageMark.inks.${s.id}`)} className={cell}>
            <input
              type="radio"
              name={name}
              checked={s === picked}
              onChange={() => onChange(s.value)}
              className="sr-only"
              aria-label={t(`imageMark.inks.${s.id}`)}
            />
            {s === picked ? ring : null}
            <span
              className="size-7 rounded-full ring-1 ring-line-strong transition-transform hover:scale-110 motion-reduce:hover:scale-100"
              style={{
                background:
                  s.value === 'auto' ? 'linear-gradient(115deg, #fff 50%, #16142b 50%)' : s.value,
              }}
            />
          </label>
        ))}
        <label title={t('imageMark.ownColour')} className={cell}>
          {picked ? null : ring}
          <input
            type="color"
            value={picked ? '#4cc9f0' : value}
            onChange={(e) => onChange(e.target.value)}
            className="sr-only"
            aria-label={t('imageMark.ownColour')}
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
      {value === 'auto' ? <p className="text-xs text-muted">{t('imageMark.autoHint')}</p> : null}
    </fieldset>
  );
}

function Logo({
  logo,
  problem,
  onPick,
  dropWhite,
  onDropWhite,
}: {
  logo: MarkLogo | null;
  problem: string | null;
  onPick: (file: File) => void;
  dropWhite: boolean;
  onDropWhite: (on: boolean) => void;
}) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-muted">{t('imageMark.logo')}</p>
      <Button
        variant="ghost"
        onClick={() => input.current?.click()}
        aria-describedby={hintId}
        className="max-w-full"
      >
        {logo ? t('imageMark.changeLogo') : t('imageMark.chooseLogo')}
      </Button>
      <p
        id={hintId}
        role={problem ? 'alert' : undefined}
        className={`mt-2 text-sm ${problem ? 'break-words text-coral' : 'truncate text-muted'}`}
        title={logo?.name}
      >
        {problem ?? logo?.name ?? t('imageMark.logoTypes')}
      </p>
      {logo?.cut ? (
        <label className="mt-2 flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm font-semibold">
          <input
            type="checkbox"
            checked={dropWhite}
            onChange={(e) => onDropWhite(e.target.checked)}
            className="size-5 accent-[var(--pick)]"
          />
          {t('imageMark.dropWhite')}
        </label>
      ) : null}
      <input
        ref={input}
        type="file"
        accept={LOGO_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="mark-logo-input"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

const ROWS = ['top', 'middle', 'bottom'] as const;
const COLS = ['Left', 'Centre', 'Right'] as const;

/** Nine spots on a tiny photo. Dragging the mark elsewhere leaves none picked. */
function Spots({ value, onChange }: { value: Spot; onChange: (spot: Spot) => void }) {
  const { t } = useI18n();
  const name = useId();
  const cells: ReactNode[] = [];
  ROWS.forEach((row, r) =>
    COLS.forEach((col, c) => {
      const spot = { x: c / 2, y: r / 2 };
      const on = value.x === spot.x && value.y === spot.y;
      const label = t(`imageMark.spots.${row}${col}`);
      cells.push(
        <label
          key={`${r}-${c}`}
          title={label}
          className="grid cursor-pointer place-items-center rounded-lg transition-colors hover:bg-line has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--pick)]"
        >
          <input
            type="radio"
            name={name}
            checked={on}
            onChange={() => onChange(spot)}
            className="sr-only"
            aria-label={label}
          />
          <span
            className={`h-2 rounded-full transition-[width,background-color] duration-200 ${on ? 'w-7 bg-[var(--pick)]' : 'w-2 bg-line-strong'}`}
          />
        </label>,
      );
    }),
  );
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{t('imageMark.position')}</legend>
      <div className="flex items-center gap-4">
        <div className="grid h-[8.5rem] w-40 shrink-0 grid-cols-3 grid-rows-3 rounded-xl border border-line-strong bg-canvas/60 p-1">
          {cells}
        </div>
        <p className="text-sm text-muted">{t('imageMark.spotHint')}</p>
      </div>
    </fieldset>
  );
}
