import type { CSSProperties } from 'react';
import type { Accent } from '../ui/accent';

/** A slider with its value on the right and a word under each end. */
export function ToneSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  accent,
  shown,
  ends,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  accent: Accent;
  shown: string;
  ends: [string, string];
  onChange: (v: number) => void;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-muted">
          {label}
        </label>
        <span className="text-sm font-semibold tabular-nums">{shown}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={shown}
        className="tone-range w-full"
        style={{ '--fill': `${fill}%`, '--tone': `var(--${accent})` } as CSSProperties}
      />
      <div aria-hidden="true" className="-mt-1 flex justify-between text-xs text-muted">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
    </div>
  );
}
