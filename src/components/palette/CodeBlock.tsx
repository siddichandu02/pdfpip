import { useState } from 'react';
import { exportPalette, type ExportFormat, type Swatch } from '../../lib/image/palette';
import { Segmented, type SegmentOption } from '../ui/Segmented';
import type { CopyState } from './useCopy';

const FORMATS: readonly SegmentOption<ExportFormat>[] = [
  { id: 'css', label: 'CSS' },
  { id: 'tailwind', label: 'Tailwind' },
  { id: 'scss', label: 'Sass' },
  { id: 'json', label: 'JSON' },
];

/** The palette as code, ready to paste into a project. */
export function CodeBlock({
  swatches,
  copier,
}: {
  swatches: readonly Swatch[];
  copier: CopyState;
}) {
  const [format, setFormat] = useState<ExportFormat>('css');
  const code = exportPalette(swatches, format);
  const label = FORMATS.find((f) => f.id === format)?.label ?? format;
  return (
    <section aria-label="Palette as code">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Segmented
          legend="Code for"
          options={FORMATS}
          value={format}
          onChange={setFormat}
          accent="coral"
          className="w-full max-w-sm"
        />
        <button
          type="button"
          onClick={() => void copier.copy(code, 'code', `the ${label} code`)}
          className="rounded-xl border border-line bg-canvas/60 px-4 py-2.5 text-sm font-semibold transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)] active:scale-95"
        >
          {copier.copied === 'code' ? 'Copied' : `Copy ${label}`}
        </button>
      </div>
      <pre
        className="mt-3 max-h-64 overflow-auto rounded-2xl border border-line bg-[#0b0b1a] p-4 text-[13px] leading-relaxed text-[#e9e7ff]"
        tabIndex={0}
        aria-label={`${label} code`}
        data-testid="palette-code"
      >
        <code>{code}</code>
      </pre>
    </section>
  );
}
