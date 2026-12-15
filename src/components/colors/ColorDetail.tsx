import {
  contrast,
  hslText,
  rgbText,
  uniqueNames,
  type Rgb,
  type Swatch,
} from '../../lib/image/palette';
import { useI18n, type Key } from '../../i18n';
import type { CopyState } from './useCopy';

const WHITE: Rgb = [255, 255, 255];
const INK: Rgb = [11, 11, 26];

function verdict(ratio: number): Key {
  if (ratio >= 7) return 'colors.verdicts.aaa';
  if (ratio >= 4.5) return 'colors.verdicts.aa';
  if (ratio >= 3) return 'colors.verdicts.large';
  return 'colors.verdicts.faint';
}

/** One colour up close: its codes to copy and how readable text is on it. */
export function ColorDetail({
  swatches,
  index,
  copier,
}: {
  swatches: readonly Swatch[];
  index: number;
  copier: CopyState;
}) {
  const { t } = useI18n();
  const s = swatches[index];
  if (!s) return null;
  const name = uniqueNames(swatches)[index] ?? s.name;
  const plain = name.replace(/-/g, ' ');
  const title = plain.charAt(0).toUpperCase() + plain.slice(1);
  const codes = [
    { label: 'Hex', value: s.hex.toUpperCase() },
    { label: 'RGB', value: rgbText(s.rgb) },
    { label: 'HSL', value: hslText(s.rgb) },
  ];
  return (
    <section aria-label={t('colors.upClose', { name })} className="flex flex-col gap-5 sm:flex-row">
      <div
        className="h-16 w-full shrink-0 rounded-2xl shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] sm:h-auto sm:w-24"
        style={{ background: s.hex }}
      />
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-lg font-bold tracking-tight">{title}</h3>
        <dl className="mt-2 grid gap-1.5">
          {codes.map((c) => (
            <div key={c.label} className="flex items-center gap-3">
              <dt className="w-10 shrink-0 text-sm text-muted">{c.label}</dt>
              <dd className="flex min-w-0 flex-1 items-center gap-3">
                <span className="min-w-0 flex-1 truncate font-semibold tabular-nums select-all">
                  {c.value}
                </span>
                <button
                  type="button"
                  onClick={() => void copier.copy(c.value, `code-${c.label}`)}
                  aria-label={t('colors.copyCode', { label: c.label, value: c.value })}
                  className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-muted underline decoration-dotted underline-offset-4 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)]"
                >
                  {copier.copied === `code-${c.label}` ? t('colors.copied') : t('colors.copy')}
                </button>
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[
            { on: 'white', bg: '#ffffff', fg: s.hex, ratio: contrast(s.rgb, WHITE) },
            { on: 'black', bg: s.hex, fg: '#0b0b1a', ratio: contrast(s.rgb, INK) },
          ].map((sample) => (
            <div
              key={sample.on}
              className="overflow-hidden rounded-xl border border-line"
              data-testid={`contrast-${sample.on}`}
            >
              {/* A sample drawn rather than written: it may be faint on purpose. */}
              <svg
                aria-hidden="true"
                viewBox="0 0 120 36"
                className="block h-9 w-full"
                preserveAspectRatio="xMinYMid meet"
                style={{ background: sample.bg }}
              >
                <text
                  x="12"
                  y="26"
                  fill={sample.fg}
                  className="font-display"
                  fontSize="20"
                  fontWeight="700"
                >
                  Aa
                </text>
              </svg>
              <div className="bg-canvas/60 px-3 py-2 text-xs">
                <p className="font-semibold">
                  {sample.on === 'white' ? t('colors.onWhite') : t('colors.blackOn')}
                </p>
                <p className="text-muted">
                  {t('colors.ratio', {
                    ratio: Math.round(sample.ratio * 10) / 10,
                    verdict: t(verdict(sample.ratio)),
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
