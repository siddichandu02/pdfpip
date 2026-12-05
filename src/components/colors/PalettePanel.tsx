import type { Rgb, Spot, Swatch } from '../../lib/image/palette';
import { Button } from '../ui';
import { ChipStrip } from './ChipStrip';
import { CodeBlock } from './CodeBlock';
import { ColorDetail } from './ColorDetail';
import { PaletteFields, type PaletteSettingsState } from './PaletteFields';
import { PaletteStage } from './PaletteStage';
import type { CopyState } from './useCopy';
import type { PalettePhoto } from './usePalettePhotos';

/** The photo and its palette, the settings, and the code to copy. */
export function PalettePanel({
  photos,
  current,
  onCurrent,
  swatches,
  active,
  selected,
  onActive,
  onSelect,
  settings,
  onSettings,
  onPick,
  canPick,
  onRemove,
  copier,
  onReset,
  onRun,
}: {
  photos: readonly PalettePhoto[];
  current: number;
  onCurrent: (i: number) => void;
  swatches: readonly Swatch[];
  /** The colour under the pointer or focus. */
  active: number | null;
  /** The colour shown up close. */
  selected: number;
  onActive: (i: number | null) => void;
  onSelect: (i: number) => void;
  settings: PaletteSettingsState;
  onSettings: (patch: Partial<PaletteSettingsState>) => void;
  onPick: (rgb: Rgb, spot: Spot | null) => void;
  canPick: boolean;
  onRemove: (i: number) => void;
  copier: CopyState;
  onReset: () => void;
  onRun: () => void;
}) {
  const many = photos.length > 1;
  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-xl font-bold tracking-tight">
          {many ? `The colours of ${photos.length} photos` : 'The colours of your photo'}
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="text-sm font-semibold text-muted underline decoration-dotted underline-offset-4 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)]"
        >
          Start the palette over
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">
        Click a chip to copy its code. Each ring on the photo shows where that colour is.
      </p>

      <div className="mt-6 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className="min-w-0 [--stage:44svh] lg:[--stage:30rem]">
          <PaletteStage
            photos={photos}
            current={current}
            onCurrent={onCurrent}
            swatches={swatches}
            active={active ?? selected}
            onActive={onActive}
            onPick={onPick}
            canPick={canPick}
          />
        </div>
        <PaletteFields
          settings={settings}
          onChange={onSettings}
          onAdd={(rgb) => onPick(rgb, null)}
          canAdd={canPick}
        />
      </div>

      <div className="mt-8">
        <ChipStrip
          swatches={swatches}
          active={active ?? selected}
          copied={copier.copied}
          onActive={onActive}
          onCopy={(i) => {
            const s = swatches[i];
            onSelect(i);
            if (s) void copier.copy(s.hex.toUpperCase(), `chip-${s.hex}-${i}`);
          }}
          onRemove={onRemove}
        />
        <p className="sr-only" aria-live="polite">
          {copier.message}
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <ColorDetail swatches={swatches} index={selected} copier={copier} />
        <CodeBlock swatches={swatches} copier={copier} />
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">
          Saves a palette card (PNG) with CSS, Tailwind, Sass and JSON files, in one zip.
        </p>
        <Button
          variant="accent"
          accent="coral"
          size="lg"
          data-main-action
          onClick={onRun}
          className="shrink-0"
        >
          Save palette
        </Button>
      </div>
    </div>
  );
}
