import { useId, useState } from 'react';
import {
  MAX_COLORS,
  MIN_COLORS,
  parseHex,
  type PaletteOrder,
  type Rgb,
} from '../../lib/image/palette';
import { Segmented, type SegmentOption } from '../ui/Segmented';

const ORDERS: readonly SegmentOption<PaletteOrder>[] = [
  { id: 'amount', label: 'Most used' },
  { id: 'light', label: 'Light first' },
  { id: 'hue', label: 'Rainbow' },
];

export interface PaletteSettingsState {
  count: number;
  order: PaletteOrder;
  skipEdges: boolean;
}

const stepBtn =
  'grid h-10 w-10 place-items-center rounded-xl text-lg font-bold transition-transform hover:bg-fg/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)] active:scale-90 disabled:opacity-35';

/** How many colours, in what order, and a way to add one by its code. */
export function PaletteFields({
  settings,
  onChange,
  onAdd,
  canAdd,
}: {
  settings: PaletteSettingsState;
  onChange: (patch: Partial<PaletteSettingsState>) => void;
  onAdd: (rgb: Rgb) => void;
  canAdd: boolean;
}) {
  const countId = useId();
  const hexId = useId();
  const [hex, setHex] = useState('');
  const [bad, setBad] = useState(false);
  const { count } = settings;
  const add = () => {
    const rgb = parseHex(hex);
    setBad(!rgb);
    if (!rgb) return;
    onAdd(rgb);
    setHex('');
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p id={countId} className="mb-2 text-sm font-semibold text-muted">
          How many colours
        </p>
        <div
          role="group"
          aria-labelledby={countId}
          className="inline-flex items-center gap-1 rounded-2xl border border-line bg-canvas/60 p-1"
        >
          <button
            type="button"
            className={stepBtn}
            aria-label="Fewer colours"
            disabled={count <= MIN_COLORS}
            onClick={() => onChange({ count: count - 1 })}
          >
            −
          </button>
          <output
            aria-live="polite"
            className="w-10 text-center font-display text-xl font-bold tabular-nums"
          >
            {count}
          </output>
          <button
            type="button"
            className={stepBtn}
            aria-label="More colours"
            disabled={count >= MAX_COLORS}
            onClick={() => onChange({ count: count + 1 })}
          >
            +
          </button>
        </div>
      </div>

      <Segmented
        legend="Order"
        options={ORDERS}
        value={settings.order}
        onChange={(order) => onChange({ order })}
        accent="coral"
      />

      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={settings.skipEdges}
          onChange={(e) => onChange({ skipEdges: e.target.checked })}
          className="mt-1 h-4 w-4 accent-[var(--coral)]"
        />
        <span>
          <span className="block font-semibold">Leave out white and black</span>
          <span className="block text-sm text-muted">
            Handy for screenshots and logos on a plain background.
          </span>
        </span>
      </label>

      <div>
        <label htmlFor={hexId} className="mb-2 block text-sm font-semibold text-muted">
          Add a colour by its code
        </label>
        <div className="flex gap-2">
          <input
            id={hexId}
            value={hex}
            onChange={(e) => {
              setHex(e.target.value);
              setBad(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add();
            }}
            placeholder="#7C5CFF"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={bad || undefined}
            aria-describedby={bad ? `${hexId}-bad` : undefined}
            disabled={!canAdd}
            className="min-w-0 flex-1 rounded-xl border border-line bg-canvas/60 px-3 py-2.5 font-semibold uppercase placeholder:text-muted/70 placeholder:normal-case focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)]"
          />
          <button
            type="button"
            onClick={add}
            disabled={!canAdd}
            className="rounded-xl border border-line px-4 font-semibold transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)] active:scale-95 disabled:opacity-40"
          >
            Add
          </button>
        </div>
        <p
          id={`${hexId}-bad`}
          className="mt-1.5 text-sm text-muted"
          role={bad ? 'alert' : undefined}
        >
          {bad
            ? 'Use six hex digits, like #7C5CFF.'
            : canAdd
              ? 'Or click the photo to pick a colour from it.'
              : 'That is as many picked colours as fit. Remove one to add another.'}
        </p>
      </div>
    </div>
  );
}
