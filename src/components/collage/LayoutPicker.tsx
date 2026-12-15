import { useId, type CSSProperties } from 'react';
import { useI18n } from '../../i18n';
import { placeFrames, type Layout } from '../../lib/image/collage-layout';
import type { Accent } from '../ui/accent';
import { layoutName } from './collageLook';

/** Every layout as a tiny board, painted in the photos' own colours. */
export function LayoutPicker({
  layouts,
  value,
  board,
  tones,
  accent,
  onChange,
}: {
  layouts: readonly Layout[];
  value: string;
  board: { width: number; height: number };
  tones: readonly (string | null)[];
  accent: Accent;
  onChange: (id: string) => void;
}) {
  const i18n = useI18n();
  const name = useId();
  const picked = layouts.find((l) => l.id === value);
  return (
    <fieldset className="min-w-0" style={{ '--pick': `var(--${accent})` } as CSSProperties}>
      <legend className="mb-2 text-sm font-semibold text-muted">
        {i18n.t('collage.layout')}{' '}
        <span className="font-normal">({picked ? layoutName(picked, i18n) : ''})</span>
      </legend>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-5">
        {layouts.map((l) => {
          const on = l.id === value;
          const label = layoutName(l, i18n);
          return (
            <label
              key={l.id}
              title={label}
              className={`group grid aspect-square cursor-pointer place-items-center rounded-xl border p-2 transition-[border-color,background-color,scale] active:scale-95 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)] motion-reduce:active:scale-100 ${
                on
                  ? 'border-[var(--pick)] bg-[color-mix(in_srgb,var(--pick)_16%,transparent)]'
                  : 'border-line hover:border-line-strong'
              }`}
            >
              <input
                type="radio"
                name={name}
                checked={on}
                onChange={() => onChange(l.id)}
                className="sr-only"
                aria-label={label}
              />
              <svg
                viewBox={`0 0 ${board.width} ${board.height}`}
                className="size-full"
                aria-hidden="true"
              >
                {placeFrames(l.tree, board, 45).frames.map((f, i) => (
                  <rect
                    key={i}
                    x={f.x}
                    y={f.y}
                    width={f.width}
                    height={f.height}
                    rx={30}
                    fill={tones[i] ?? 'var(--line-strong)'}
                    stroke="var(--line-strong)"
                    strokeWidth={14}
                    className="transition-opacity group-hover:opacity-100"
                    opacity={on ? 1 : 0.72}
                  />
                ))}
              </svg>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
