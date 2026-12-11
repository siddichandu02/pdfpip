import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Helper } from './Helper';
import {
  BELT_Y,
  COUNT,
  CRANK,
  DRUM,
  FLOOR_Y,
  PHOTO,
  PITCH,
  PRINT_H as H,
  PRINT_W as W,
  TILES,
  drumTurn,
  hungAt,
  printAct,
  printedAt,
  shiftAt,
} from './pilots/printPlan';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';

/** Props for the Watermark photos tool's wait scene. */
export interface PrintSceneProps {
  /** Overall progress, 0 to 1. Photos pass under the roller as it grows. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The user's photos, in turn. Plain landscapes when missing. */
  photos?: readonly string[];
  /** The watermark as a picture. */
  mark?: string;
  tiled?: boolean;
  /** Extra classes for the scene's box. */
  className?: string;
}

const edge = '#3b3358';
/** Where the helper runs while the 3D press is up: on top of the 3D drum, which sits lower. */
const HELPER_3D_Y = 80;

/** A little landscape for when there is no real photo. */
function Landscape({ i }: { i: number }) {
  const sky = ['#4cc9f0', '#ffc857', '#ff9db1', '#b9a6ff'][i % 4];
  return (
    <g>
      <rect width={PHOTO.w} height={PHOTO.h} fill={sky} />
      <circle cx={34} cy={10} r={4.5} fill="#fff8dc" />
      <path d={`M0 ${PHOTO.h} L14 15 L25 27 L32 20 L${PHOTO.w} ${PHOTO.h} Z`} fill="#3d7d6b" />
    </g>
  );
}

function MarkOn({ href, tiled, accent }: { href?: string; tiled?: boolean; accent: Accent }) {
  const spots: readonly (readonly number[])[] = tiled ? TILES : [[PHOTO.w / 2, PHOTO.h / 2]];
  const w = tiled ? 17 : 36;
  return (
    <g data-part="print-mark">
      {spots.map(([x = 0, y = 0], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(-20)`}>
          {href ? (
            <image
              href={href}
              x={-w / 2}
              y={-w / 4}
              width={w}
              height={w / 2}
              preserveAspectRatio="xMidYMid meet"
            />
          ) : (
            <rect
              x={-w / 2}
              y={-2.2}
              width={w}
              height={4.4}
              rx={2.2}
              fill={`var(--${accent})`}
              fillOpacity={0.85}
            />
          )}
        </g>
      ))}
    </g>
  );
}

/**
 * Photo watermark story, the paint roller with a twist: the roller is now a
 * printing drum. Intro: photos wait on a belt and Pip grabs the crank.
 * Action: Pip cranks, the photos slide under the drum and the user's real
 * mark is on them when they come out the other side, while a paper helper
 * runs on top of the drum like a log roller. Finale: the drum stops, the
 * helper hops and the prints sparkle. With reduced motion nothing spins.
 * With WebGL the 3D press takes over (print3d.ts): Pip turns a flywheel, the
 * drum prints onto photos lying on a tilted bed and the prints fly up to a
 * drying line; the helper keeps running on the 3D drum.
 */
export function PrintScene({
  progress,
  accent = 'sunshine',
  photos = [],
  mark,
  tiled,
  className = '',
}: PrintSceneProps) {
  const still = useStillMotion();
  const id = `print-${useId().replace(/:/g, '')}`;
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const finished = p >= 1;
  const turning = !still && !finished;
  const shift = shiftAt(p);
  const ease = still
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 120, damping: 24, mass: 0.6 };
  const printed = printedAt(p);
  const turn = drumTurn(shift);
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;
  const pip = accent === 'coral' ? 'violet' : 'coral';

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="print-scene"
      data-printed={printed}
      data-hung={hungAt(p, finished ? 1 : 0)}
      data-act={printAct(p)}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={`${id}-belt`}>
              <rect x={152} y={BELT_Y - 50} width={146} height={56} />
            </clipPath>
            <clipPath id={`${id}-done`}>
              <rect x={100} y={0} width={DRUM.x - 100} height={H} />
            </clipPath>
            <clipPath id={`${id}-photo`}>
              <rect width={PHOTO.w} height={PHOTO.h} rx={2} />
            </clipPath>
          </defs>

          <g data-part="print-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* Table with a roller belt */}
            <path
              d={`M166 ${BELT_Y + 8} V${FLOOR_Y} M288 ${BELT_Y + 8} V${FLOOR_Y}`}
              stroke="#8a6a52"
              strokeWidth={5}
              strokeLinecap="round"
            />
            <rect x={150} y={FLOOR_Y} width={148} height={3} rx={1.5} fill="#4b4466" />
            <rect x={150} y={BELT_Y} width={148} height={9} rx={4.5} fill="#4b4466" />
            {Array.from({ length: 9 }, (_, i) => (
              <motion.g
                key={i}
                initial={false}
                animate={{ rotate: still ? 0 : turn * 2 }}
                transition={ease}
                style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              >
                <circle cx={158 + i * 16.5} cy={BELT_Y + 4.5} r={3} fill="#6c6590" />
                <path
                  d={`M${156 + i * 16.5} ${BELT_Y + 4.5} h4`}
                  stroke="#a9a2c8"
                  strokeWidth={1}
                />
              </motion.g>
            ))}

            {/* Photos on the belt. Left of the drum they carry the mark. */}
            <g clipPath={`url(#${id}-belt)`}>
              {Array.from({ length: COUNT }, (_, i) => {
                const href = photos.length ? photos[i % photos.length] : undefined;
                const x = { x: DRUM.x + 4 + i * PITCH - shift };
                const y = BELT_Y - PHOTO.h - 1;
                return (
                  <g key={i}>
                    <motion.g initial={false} animate={x} transition={ease} data-part="print-photo">
                      <g transform={`translate(0 ${y})`}>
                        <rect
                          x={-2}
                          y={-2}
                          width={PHOTO.w + 4}
                          height={PHOTO.h + 3}
                          rx={2.5}
                          fill="#fbf9ff"
                          stroke={edge}
                          strokeWidth={0.7}
                        />
                        <g clipPath={`url(#${id}-photo)`}>
                          {href ? (
                            <image
                              href={href}
                              width={PHOTO.w}
                              height={PHOTO.h}
                              preserveAspectRatio="xMidYMid slice"
                            />
                          ) : (
                            <Landscape i={i} />
                          )}
                        </g>
                      </g>
                    </motion.g>
                    <g clipPath={`url(#${id}-done)`}>
                      <motion.g initial={false} animate={x} transition={ease}>
                        <g transform={`translate(0 ${y})`}>
                          <g clipPath={`url(#${id}-photo)`}>
                            <MarkOn href={mark} tiled={tiled} accent={accent} />
                          </g>
                        </g>
                      </motion.g>
                    </g>
                  </g>
                );
              })}
            </g>

            {/* Post that holds the drum, and the ink roller that feeds it */}
            <path
              d={`M${DRUM.x - 4} ${BELT_Y} V${DRUM.y} h8 V${BELT_Y}`}
              fill="#8f88b3"
              stroke={edge}
              strokeWidth={0.8}
            />
            <circle
              cx={DRUM.x + 25}
              cy={DRUM.y - 9}
              r={8}
              fill={`var(--${accent})`}
              stroke={edge}
              strokeWidth={0.8}
            />
            <circle cx={DRUM.x + 25} cy={DRUM.y - 9} r={2} fill={edge} />

            {/* Drive belt from the crank */}
            <path
              d={`M${CRANK.x - 1.5} ${CRANK.y - 4} L${DRUM.x - 1.5} ${DRUM.y - 4} M${CRANK.x + 1.5} ${CRANK.y + 4} L${DRUM.x + 1.5} ${DRUM.y + 4}`}
              stroke={edge}
              strokeWidth={1.4}
            />

            {/* The drum, with raised type round its rim */}
            <g transform={`translate(${DRUM.x} ${DRUM.y})`} data-part="drum" data-turning={turning}>
              <motion.g
                initial={false}
                animate={{ rotate: still ? 0 : turn }}
                transition={ease}
                style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              >
                {/* Keeps the middle of the group's box on the axle. */}
                <circle r={DRUM.r + 4} fill="transparent" />
                {Array.from({ length: 10 }, (_, i) => (
                  <rect
                    key={i}
                    x={-2.6}
                    y={-DRUM.r - 2.6}
                    width={5.2}
                    height={5}
                    rx={1}
                    fill={`var(--${accent})`}
                    transform={`rotate(${i * 36})`}
                  />
                ))}
                <circle r={DRUM.r} fill="#f3efff" stroke={edge} strokeWidth={1} />
                <circle
                  r={DRUM.r - 5}
                  fill="none"
                  stroke={`var(--${accent})`}
                  strokeWidth={2.4}
                  strokeDasharray="7 5"
                />
                <path
                  d={`M0 0 V-${DRUM.r - 7} M0 0 L9 5 M0 0 L-9 5`}
                  stroke="#8f88b3"
                  strokeWidth={2}
                  strokeLinecap="round"
                />
                <circle r={3.4} fill={edge} />
              </motion.g>
            </g>
          </g>

          {/* The helper runs on the drum, then hops for joy. */}
          <motion.g
            data-part="helper-job"
            data-job="run"
            data-working={turning}
            animate={turning ? { y: [0, -3, 0], rotate: [-5, 5, -5] } : { y: 0, rotate: 0 }}
            transition={
              turning ? { duration: 0.5, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }
            }
            style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
          >
            <Helper
              x={DRUM.x}
              y={ghost ? HELPER_3D_Y : DRUM.y - DRUM.r - 22}
              color={accent === 'mint' ? 'sky' : 'mint'}
              hopping={!still && finished}
            />
          </motion.g>

          {finished && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: 162, y: 78 },
                { x: 196, y: 70 },
                { x: DRUM.x + 34, y: 38 },
              ]}
            />
          ) : null}
        </svg>
        <Pip
          pose={finished ? 'celebrate' : 'hold'}
          accent={pip}
          className={`absolute top-0 left-0 h-full transition-opacity duration-300 ${ghost ? 'opacity-0' : ''}`}
        />
        {/* The crank turns in front of Pip's paw. */}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
          style={ghost ? { display: 'none' } : undefined}
        >
          <path
            d={`M${CRANK.x} ${CRANK.y} V${BELT_Y}`}
            stroke="#8f88b3"
            strokeWidth={4}
            strokeLinecap="round"
          />
          <g transform={`translate(${CRANK.x} ${CRANK.y})`}>
            <circle r={5} fill="#8f88b3" stroke={edge} strokeWidth={0.8} />
            <motion.g
              animate={turning ? { rotate: -360 } : { rotate: 0 }}
              transition={
                turning ? { duration: 1.6, repeat: Infinity, ease: 'linear' } : { duration: 0.3 }
              }
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            >
              <circle r={18} fill="transparent" />
              <path d="M0 0 H-14" stroke={edge} strokeWidth={3} strokeLinecap="round" />
              <circle cx={-14} r={3.6} fill="#d79a68" stroke={edge} strokeWidth={0.8} />
            </motion.g>
          </g>
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="photo-mark"
          width={W}
          height={H}
          progress={p}
          pip={pip}
          accent={accent}
          thumbs={photos}
          mark={{ picture: mark, tiled }}
        />
      </With3DHelpers>
    </div>
  );
}
