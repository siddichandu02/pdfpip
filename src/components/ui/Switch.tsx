import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from './accent';

/** An on/off switch with a short hint under it. */
export function Switch({
  on,
  disabled,
  accent,
  onChange,
  label,
  hint,
}: {
  on: boolean;
  disabled?: boolean;
  accent: Accent;
  onChange: (on: boolean) => void;
  label: string;
  hint: string;
}) {
  const still = useStillMotion();
  const hintId = useId();
  return (
    <div className={disabled ? 'opacity-50' : ''}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-describedby={hintId}
        disabled={disabled}
        onClick={() => onChange(!on)}
        className="flex w-full items-center justify-between gap-4 rounded-xl text-left font-semibold disabled:cursor-not-allowed"
      >
        {label}
        <span
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
            on ? 'border-transparent' : 'border-line bg-canvas/60'
          } ${on ? 'justify-end' : 'justify-start'}`}
          style={on ? { background: `var(--${accent})` } : undefined}
        >
          <motion.span
            layout={!still}
            transition={{ type: 'spring', stiffness: 600, damping: 32 }}
            className="size-[1.375rem] rounded-full bg-white shadow-soft"
          />
        </span>
      </button>
      <p id={hintId} className="mt-1 text-xs text-muted">
        {hint}
      </p>
    </div>
  );
}
