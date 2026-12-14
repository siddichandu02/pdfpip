import { motion } from 'framer-motion';
import { useId, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { useI18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import { accentText, type Accent } from '../ui/accent';
import { dialAngle } from './markMeasure';

const ANGLES = [
  { value: 0, word: 'flat' },
  { value: 45 },
  { value: -45 },
  { value: 90, word: 'upright' },
] as const;

/**
 * A half dial for the angle: drag the handle round, use the keys, or tap a
 * preset. The little "Aa" on the arm leans just like the watermark will.
 */
export function AngleDial({
  value,
  accent,
  onChange,
}: {
  value: number;
  accent: Accent;
  onChange: (n: number) => void;
}) {
  const still = useStillMotion();
  const labelId = useId();
  const { t: say } = useI18n();
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const cx = 14;
  const cy = 62;
  const r = 50;
  const t = (value * Math.PI) / 180;
  const hx = cx + r * Math.cos(t);
  const hy = cy - r * Math.sin(t);

  const fromPointer = (e: PointerEvent<SVGSVGElement>) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const k = 72 / box.width;
    onChange(dialAngle((e.clientX - box.left) * k - cx, (e.clientY - box.top) * k - cy));
  };

  const keys = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 15 : 1;
    const next =
      e.key === 'ArrowUp' || e.key === 'ArrowRight'
        ? value + step
        : e.key === 'ArrowDown' || e.key === 'ArrowLeft'
          ? value - step
          : e.key === 'PageUp'
            ? value + 15
            : e.key === 'PageDown'
              ? value - 15
              : e.key === 'Home'
                ? -90
                : e.key === 'End'
                  ? 90
                  : null;
    if (next === null) return;
    e.preventDefault();
    onChange(Math.max(-90, Math.min(90, next)));
  };

  const ticks = Array.from({ length: 13 }, (_, i) => -90 + i * 15);

  return (
    <div>
      <p id={labelId} className="mb-2 text-sm font-semibold text-muted">
        {say('dial.angle')}
      </p>
      <div className="flex items-center gap-4">
        <svg
          ref={svg}
          viewBox="0 0 72 124"
          role="slider"
          tabIndex={0}
          aria-labelledby={labelId}
          aria-valuemin={-90}
          aria-valuemax={90}
          aria-valuenow={value}
          aria-valuetext={say('dial.degrees', { n: value })}
          data-testid="angle-dial"
          onKeyDown={keys}
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            fromPointer(e);
          }}
          onPointerMove={(e) => {
            if (dragging.current) fromPointer(e);
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
          className="h-32 w-auto shrink-0 cursor-grab touch-none rounded-2xl outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)] active:cursor-grabbing"
          style={{ '--pick': `var(--${accent})` } as CSSProperties}
        >
          <path
            d={`M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r}`}
            fill={`color-mix(in srgb, var(--${accent}) 10%, transparent)`}
            stroke="var(--line-strong)"
            strokeWidth="1.5"
          />
          {ticks.map((d) => {
            const a = (d * Math.PI) / 180;
            const long = d % 45 === 0;
            const r1 = r - (long ? 9 : 5);
            return (
              <line
                key={d}
                x1={cx + r1 * Math.cos(a)}
                y1={cy - r1 * Math.sin(a)}
                x2={cx + (r - 1.5) * Math.cos(a)}
                y2={cy - (r - 1.5) * Math.sin(a)}
                stroke="var(--muted)"
                strokeOpacity={long ? 0.8 : 0.4}
                strokeWidth={long ? 1.6 : 1}
                strokeLinecap="round"
              />
            );
          })}
          <line
            x1={cx}
            y1={cy}
            x2={hx}
            y2={hy}
            stroke={`var(--${accent})`}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <text
            transform={`translate(${cx + r * 0.52 * Math.cos(t)} ${cy - r * 0.52 * Math.sin(t)}) rotate(${-value})`}
            textAnchor="middle"
            dy="-5"
            fontSize="11"
            fontWeight="800"
            fill="currentColor"
            className="select-none"
          >
            Aa
          </text>
          <circle cx={cx} cy={cy} r="4" fill={`var(--${accent})`} />
          <motion.circle
            cx={hx}
            cy={hy}
            r="8"
            fill="#fff"
            stroke={`var(--${accent})`}
            strokeWidth="3"
            initial={false}
            whileHover={still ? undefined : { scale: 1.2 }}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          />
        </svg>
        <div className="min-w-0">
          <p
            className={`font-display text-3xl font-bold tabular-nums ${accentText[accent]}`}
            aria-hidden="true"
          >
            {value}°
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={say('dial.quick')}>
            {ANGLES.map((a) => (
              <button
                key={a.value}
                type="button"
                aria-pressed={value === a.value}
                onClick={() => onChange(a.value)}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition-[border-color,color,scale] active:scale-95 motion-reduce:active:scale-100 ${
                  value === a.value
                    ? `border-[var(--pick)] ${accentText[accent]}`
                    : 'border-line text-muted hover:border-line-strong hover:text-fg'
                }`}
                style={{ '--pick': `var(--${accent})` } as CSSProperties}
              >
                {'word' in a ? say(`dial.${a.word}`) : `${a.value}°`}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
