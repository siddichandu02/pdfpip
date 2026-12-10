import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Helper } from './Helper';
import { Sparkles } from './Sparkles';
import {
  BOARD,
  BOARD_H as H,
  BOARD_W as W,
  BULBS,
  COUNT,
  FLOOR_Y,
  PAW,
  SLOTS,
  litAt,
  pinnedAt,
} from './pilots/boardPlan';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import { With3DHelpers } from './With3DHelpers';

/** Props for the Collage tool's wait scene. */
export interface BoardSceneProps {
  /** Overall progress, 0 to 1. A photo is pinned up as each share passes. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The user's photos, in turn. Plain landscapes when missing. */
  photos?: readonly string[];
  /** Extra classes for the scene's box. */
  className?: string;
}

const BULB_COLORS = ['var(--sunshine)', 'var(--coral)', 'var(--mint)', 'var(--sky)'];

const edge = '#3b3358';

/** A little landscape for when there is no real photo. */
function Landscape({ i, w, h }: { i: number; w: number; h: number }) {
  const sky = ['#4cc9f0', '#ffc857', '#ff9db1', '#b9a6ff', '#8be0bd', '#ffb38a'][i % 6];
  return (
    <g>
      <rect width={w} height={h} fill={sky} />
      <circle cx={w * 0.72} cy={h * 0.3} r={4} fill="#fff8dc" />
      <path
        d={`M0 ${h} L${w * 0.35} ${h * 0.45} L${w * 0.6} ${h * 0.8} L${w * 0.75} ${h * 0.6} L${w} ${h} Z`}
        fill="#3d7d6b"
      />
    </g>
  );
}

/**
 * Collage story: Pip dresses a cork board. Intro: an empty board with a dead
 * string of lights, Pip holding the first photo. Action: one photo after
 * another sails from Pip's paw to its place and swings on its pin, while a
 * paper helper runs along the top of the board to push each pin in, and every
 * photo lights more bulbs. Finale: the whole string glows. With reduced motion
 * photos simply appear. Where WebGL is on, a 3D Pip takes over and throws a
 * dart through each photo into the cork (see pilots/board3d.ts); the flat
 * board steps aside and the helper screws in the bulbs instead.
 */
export function BoardScene({
  progress,
  accent = 'sky',
  photos = [],
  className = '',
}: BoardSceneProps) {
  const still = useStillMotion();
  const id = `board-${useId().replace(/:/g, '')}`;
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const finished = p >= 1;
  const pinned = pinnedAt(p);
  const lit = litAt(p);
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const hrefOf = (i: number) => (photos.length ? photos[i % photos.length] : undefined);
  const next = SLOTS[Math.min(COUNT - 1, pinned)] ?? SLOTS[0];
  // With the 3D Pip throwing darts, the helper screws in each bulb as it wakes.
  const bulbX = (BULBS[Math.max(0, lit - 1)] ?? { x: BOARD.x }).x;
  const helperX = finished ? BOARD.x + BOARD.w / 2 : ghost ? bulbX : next.x;

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="board-scene"
      data-pinned={pinned}
      data-lit={lit}
      data-act={finished ? 'finale' : 'action'}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            {SLOTS.map((s, i) => (
              <clipPath key={i} id={`${id}-${i}`}>
                <rect width={s.w - 4} height={s.h - 4} rx={1} />
              </clipPath>
            ))}
            <pattern id={`${id}-cork`} width={11} height={9} patternUnits="userSpaceOnUse">
              <rect width={11} height={9} fill="#d6a671" />
              <circle cx={2} cy={2} r={0.8} fill="#b98450" />
              <circle cx={7.5} cy={5} r={0.6} fill="#eac497" />
              <circle cx={5} cy={8} r={0.5} fill="#b98450" />
              <circle cx={9.5} cy={1} r={0.5} fill="#c8935c" />
            </pattern>
          </defs>

          <g data-part="board-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* Easel legs and floor */}
            <path
              d={`M${BOARD.x + 18} ${BOARD.y + BOARD.h} L${BOARD.x + 8} ${FLOOR_Y} M${BOARD.x + BOARD.w - 18} ${BOARD.y + BOARD.h} L${BOARD.x + BOARD.w - 8} ${FLOOR_Y}`}
              stroke="#8a6a52"
              strokeWidth={5}
              strokeLinecap="round"
            />
            <rect x={160} y={FLOOR_Y} width={136} height={3} rx={1.5} fill="#4b4466" />

            <rect
              x={BOARD.x}
              y={BOARD.y}
              width={BOARD.w}
              height={BOARD.h}
              rx={3}
              fill={`url(#${id}-cork)`}
              stroke="#8a6a52"
              strokeWidth={4}
            />

            {/* Photos: the held one waits at the paw, the pinned ones hang. */}
            {SLOTS.map((s, i) => {
              const up = i < pinned;
              const held = i === pinned && !finished;
              if (!up && !held) return null;
              const href = hrefOf(i);
              const at = up
                ? { x: s.x, y: s.y, rotate: s.r, scale: 1 }
                : { x: PAW.x + 3, y: PAW.y, rotate: 6, scale: 0.85 };
              return (
                <motion.g
                  key={i}
                  data-part={up ? 'pinned-photo' : 'held-photo'}
                  initial={
                    still || up ? false : { x: PAW.x - 4, y: PAW.y + 14, rotate: -14, scale: 0.4 }
                  }
                  animate={at}
                  transition={
                    still
                      ? { duration: 0 }
                      : {
                          type: 'spring',
                          stiffness: 110,
                          damping: 15,
                          // It swings a while on its pin after it lands.
                          rotate: { type: 'spring', stiffness: 160, damping: 6 },
                        }
                  }
                  style={{ transformBox: 'fill-box', transformOrigin: '50% 8%' }}
                >
                  <g transform={`translate(${-s.w / 2} ${-s.h / 2})`}>
                    <rect y={1.5} width={s.w} height={s.h} rx={1.5} fill="#1b1033" opacity={0.22} />
                    <rect
                      width={s.w}
                      height={s.h}
                      rx={1.5}
                      fill="#fffdf8"
                      stroke={edge}
                      strokeWidth={0.5}
                    />
                    <g transform="translate(2 2)" clipPath={`url(#${id}-${i})`}>
                      {href ? (
                        <image
                          href={href}
                          width={s.w - 4}
                          height={s.h - 4}
                          preserveAspectRatio="xMidYMid slice"
                        />
                      ) : (
                        <Landscape i={i} w={s.w - 4} h={s.h - 4} />
                      )}
                    </g>
                  </g>
                </motion.g>
              );
            })}
            {SLOTS.slice(0, pinned).map((s, i) => (
              <motion.g
                key={i}
                data-part="pin"
                initial={still ? false : { opacity: 0, y: -14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: still ? 0 : 0.22, duration: 0.16 }}
              >
                <circle cx={s.x} cy={s.y - s.h / 2 + 2} r={2.6} fill={edge} opacity={0.25} />
                <circle cx={s.x} cy={s.y - s.h / 2 + 1} r={2.6} fill={`var(--${accent})`} />
                <circle cx={s.x - 0.8} cy={s.y - s.h / 2 + 0.2} r={0.8} fill="#fff" opacity={0.8} />
              </motion.g>
            ))}

            {/* A string of lights along the top; each photo wakes some of it. */}
            <polyline
              points={BULBS.map((b) => `${b.x},${b.y}`).join(' ')}
              fill="none"
              stroke={edge}
              strokeWidth={1}
            />
            {BULBS.map((b, i) => {
              const on = i < lit;
              const color = BULB_COLORS[i % BULB_COLORS.length];
              return (
                <g key={i} data-part="bulb" data-on={on}>
                  <motion.circle
                    cx={b.x}
                    cy={b.y + 3.4}
                    r={7}
                    fill={color}
                    initial={false}
                    animate={{ opacity: on ? (finished && !still ? [0.2, 0.5, 0.2] : 0.28) : 0 }}
                    transition={
                      on && finished && !still
                        ? { duration: 1.1, repeat: Infinity, delay: (i % 3) * 0.2 }
                        : { duration: 0.25 }
                    }
                  />
                  <rect x={b.x - 1.1} y={b.y - 0.6} width={2.2} height={2.2} fill={edge} />
                  <circle cx={b.x} cy={b.y + 3.4} r={2.3} fill={on ? color : '#6c6590'} />
                </g>
              );
            })}
          </g>

          {/* The helper runs along the top to the next pin (or, with the 3D Pip, the next bulb). */}
          <motion.g
            data-part="helper-job"
            data-job={ghost ? 'lights' : 'pin'}
            data-working={!still && !finished}
            initial={false}
            animate={{ x: helperX, y: BOARD.y - 22 }}
            transition={
              still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 16, mass: 0.7 }
            }
          >
            <motion.g
              key={ghost ? `lit-${lit}` : pinned}
              animate={still || (ghost ? lit === 0 : pinned === 0) ? { y: 0 } : { y: [0, -9, 0] }}
              transition={{ duration: 0.32 }}
            >
              <Helper
                x={0}
                y={0}
                color={accent === 'mint' ? 'sunshine' : 'mint'}
                hopping={!still && finished}
              />
            </motion.g>
          </motion.g>

          {finished && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: 172, y: 26 },
                { x: 280, y: 24 },
                { x: 290, y: 146 },
              ]}
            />
          ) : null}
        </svg>
        <Pip
          pose={finished ? 'celebrate' : 'hold'}
          accent={pip}
          className={`absolute top-0 left-0 h-full transition-opacity duration-300 ${ghost ? 'opacity-0' : ''}`}
        />
        <Pip3DSlot
          pip3d={pip3d}
          kind="collage"
          width={W}
          height={H}
          progress={p}
          pip={pip}
          accent={accent}
          thumbs={photos}
        />
      </With3DHelpers>
    </div>
  );
}
