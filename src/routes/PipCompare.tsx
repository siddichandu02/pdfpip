/*
 * The Pip lab's 2D vs 3D comparison: the flat SVG Pip and a still 3D Pip side
 * by side in the same accent, so their colours and sharpness can be checked
 * against each other in both themes and at different screen densities.
 */
import { lazy, Suspense, useState } from 'react';
import { Pip } from '../components/pip/Pip';
import type { Accent } from '../components/ui';
import { canUse3D } from '../components/wait/scenes/three';

const PipStill3D = lazy(() => import('../components/pip3d/PipStill3D'));

const ACCENTS: Accent[] = ['coral', 'violet', 'mint', 'sunshine', 'sky'];
/** Densities to try; "Screen" follows the device (up to 2x). */
const DENSITIES = [
  { label: 'Screen', value: undefined },
  { label: '1x', value: 1 },
  { label: '1.5x', value: 1.5 },
  { label: '2x', value: 2 },
] as const;

function Chips<T>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-semibold text-muted">{label}</span>
      {options.map((o) => (
        <button
          key={o.label}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className="rounded-full border border-line px-3 py-1 text-sm font-semibold capitalize transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet aria-pressed:border-transparent aria-pressed:bg-violet-fill aria-pressed:text-white"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** 2D and 3D Pip next to each other, with accent and density pickers. */
export function PipCompare() {
  const [accent, setAccent] = useState<Accent>('coral');
  const [dpr, setDpr] = useState<number | undefined>(undefined);
  const webgl = canUse3D();

  return (
    <section aria-labelledby="compare-heading" className="mt-12">
      <h2 id="compare-heading" className="font-display text-3xl font-bold tracking-tight">
        2D and 3D side by side
      </h2>
      <p className="mt-2 max-w-xl text-muted">
        The page-facing folds of the 3D fox should match the flat drawing&apos;s colour, with the
        far side still in clear shade.
      </p>
      <div className="mt-4 flex flex-col gap-3">
        <Chips
          label="Accent"
          options={ACCENTS.map((a) => ({ label: a, value: a }))}
          value={accent}
          onChange={setAccent}
        />
        <Chips label="Density" options={DENSITIES} value={dpr} onChange={setDpr} />
      </div>
      <div
        data-testid="pip-compare"
        className="mt-4 grid grid-cols-2 gap-4 rounded-panel border border-line bg-surface p-6 shadow-soft backdrop-blur-xl"
      >
        <figure className="flex flex-col items-center">
          <Pip accent={accent} className="h-56 sm:h-72" title={`Flat Pip in ${accent}`} />
          <figcaption className="mt-3 font-semibold">2D</figcaption>
        </figure>
        <figure className="flex flex-col items-center">
          <div className="h-56 w-full sm:h-72">
            {webgl ? (
              <Suspense fallback={null}>
                <PipStill3D accent={accent} dpr={dpr} />
              </Suspense>
            ) : (
              <p className="pt-20 text-center text-sm text-muted">This browser cannot draw 3D.</p>
            )}
          </div>
          <figcaption className="mt-3 font-semibold">3D</figcaption>
        </figure>
      </div>
    </section>
  );
}
