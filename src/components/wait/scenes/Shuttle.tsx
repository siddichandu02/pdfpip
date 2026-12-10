/*
 * A helper on a job: walks back and forth between two points with something
 * in its arms (a sheet, a lid, a broom), plus the small loads helpers carry.
 * Most scenes use this instead of placing a Helper by hand.
 */
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import type { Accent } from '../../ui/accent';
import { Helper } from './Helper';

export interface ShuttleProps {
  /** Where the helper picks its load up (scene x of its feet's middle). */
  from: number;
  /** Where it puts the load down. */
  to: number;
  /** Helper's y, as for Helper. */
  y: number;
  color: Accent;
  /** Seconds for one round trip. */
  cycle?: number;
  /** Seconds before the first trip. */
  delay?: number;
  /** True while the job runs; otherwise the helper stands at `rest`. */
  working: boolean;
  /** Where the helper stands when it is not working. Defaults to `to`. */
  rest?: number;
  /** Reduced motion: no trips, the helper stands at `rest`. */
  still?: boolean;
  /** What the helper carries on the way out, drawn around (0, 0) above its head. */
  load?: ReactNode;
  /** Something it pushes along the floor both ways, drawn around (0, 0) in front of its feet. */
  tool?: ReactNode;
  /** Cheering (used in finales). */
  hopping?: boolean;
  /** Names the job for tests, e.g. "feed" or "sweep". */
  job: string;
}

/** Share of a trip spent walking out, standing, walking back. */
const TIMES = [0, 0.4, 0.5, 0.9, 1];

/**
 * A paper helper with a job: it walks a load from one spot to another, puts it
 * down and comes back for the next, or pushes a tool (a broom, a squeegee) to
 * and fro. The load and tool stay flat SVG, so they show in front of the 3D
 * helper too; the helper's marker says it is carrying, which lifts the 3D
 * helper's wings as if it holds the load up.
 */
export function Shuttle({
  from,
  to,
  y,
  color,
  cycle = 2.4,
  delay = 0,
  working,
  rest = to,
  still = false,
  load,
  tool,
  hopping = false,
  job,
}: ShuttleProps) {
  const moving = working && !still;
  // Tools point the way the load goes.
  const dir = to < from ? -1 : 1;
  const loop = { duration: cycle, delay, repeat: Infinity, ease: 'easeInOut' as const };
  return (
    <motion.g
      data-part="helper-job"
      data-job={job}
      data-working={moving}
      initial={false}
      animate={moving ? { x: [from, to, to, from, from] } : { x: rest }}
      transition={
        moving
          ? { ...loop, times: TIMES }
          : still
            ? { duration: 0 }
            : { type: 'spring', stiffness: 120, damping: 18 }
      }
    >
      {/* A little bob with every step while it walks. */}
      <motion.g
        animate={moving ? { y: [0, -1.6, 0] } : { y: 0 }}
        transition={moving ? { duration: 0.32, repeat: Infinity, ease: 'easeOut' } : undefined}
      >
        <Helper x={0} y={y} color={color} hopping={hopping} carrying={moving && Boolean(load)} />
        {tool && moving ? (
          <g data-part="helper-tool" transform={`translate(0 ${y + 17}) scale(${dir} 1)`}>
            {tool}
          </g>
        ) : null}
      </motion.g>
      {load && moving ? (
        <motion.g
          data-part="helper-load"
          animate={{ opacity: [1, 1, 0, 0, 1], y: [0, 0, 7, 7, 0] }}
          transition={{
            ...loop,
            ease: 'linear',
            times: [0, 0.42, 0.48, 0.97, 1],
          }}
        >
          <g transform={`translate(0 ${y - 17})`}>{load}</g>
        </motion.g>
      ) : null}
    </motion.g>
  );
}

/** A tiny sheet of paper, for helpers to carry. */
export function Sheet({
  fill = '#fbf9ff',
  w = 11,
  h = 14,
}: {
  fill?: string;
  w?: number;
  h?: number;
}) {
  return (
    <g>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={1}
        fill={fill}
        stroke="#3b3358"
        strokeWidth={0.6}
      />
      <path
        d={`M${-w / 2 + 2} ${-h / 2 + 4} h${w - 4} M${-w / 2 + 2} ${-h / 2 + 7} h${w - 6}`}
        stroke="#3b3358"
        strokeOpacity={0.4}
        strokeWidth={0.8}
      />
    </g>
  );
}

/** A small push broom with its bristles on the floor. */
export function Broom() {
  return (
    <g>
      <path d="M-2 -16 L7 0" stroke="#8a6a4f" strokeWidth={1.6} strokeLinecap="round" />
      <rect
        x={3}
        y={-1}
        width={10}
        height={3}
        rx={1}
        fill="#c98f4a"
        stroke="#3b3358"
        strokeWidth={0.5}
      />
      <path d="M4 2 v2 M6.5 2 v2 M9 2 v2 M11.5 2 v2" stroke="#e2b36b" strokeWidth={0.8} />
    </g>
  );
}
