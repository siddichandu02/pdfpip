import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import { Shuttle } from './Shuttle';
import { Sparkles } from './Sparkles';
import {
  CAN,
  CANS_FROM,
  CANS_TO,
  FLOOR_Y,
  PAINT_H as H,
  PAINT_W as W,
  PIC,
  canFill,
  canX,
  paintAct,
  paletteOf,
} from './pilots/paintPlan';
import { With3DHelpers } from './With3DHelpers';

/** Props for the Color palette tool's wait scene. */
export interface PaintSceneProps {
  /** Overall progress, 0 to 1. A can fills as each share passes. */
  progress: number;
  /** The palette being saved, as hex. A few house colours when missing. */
  colors?: readonly string[];
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The user's photo. A little landscape when missing. */
  photo?: string;
  /** Extra classes for the scene's box. */
  className?: string;
}

const edge = '#3b3358';

/** A little landscape, for when there is no real photo. */
function Landscape({ w, h }: { w: number; h: number }) {
  return (
    <g>
      <rect width={w} height={h} fill="#8ecae6" />
      <circle cx={w * 0.75} cy={h * 0.3} r={5} fill="#ffc857" />
      <path d={`M0 ${h * 0.75} L${w * 0.3} ${h * 0.42} L${w * 0.55} ${h * 0.7} Z`} fill="#3a2e8c" />
      <path
        d={`M${w * 0.35} ${h} L${w * 0.7} ${h * 0.5} L${w} ${h * 0.8} V${h} Z`}
        fill="#ff6b8b"
      />
      <rect y={h * 0.82} width={w} height={h * 0.18} fill="#3ddc97" />
    </g>
  );
}

/**
 * Colour palette story: Pip squeezes the colours out of a picture. Intro: the
 * photo sits on an easel with a row of empty paint cans on the floor. Action:
 * a drop of each palette colour falls out of the photo into the next can,
 * which fills up, while Pip tips a bucket and the helper carries lids to the
 * full cans. Finale: a fan of paint chips in the real colours opens over the
 * cans. With reduced motion the cans simply fill.
 */
export function PaintScene({
  progress,
  colors,
  accent = 'sunshine',
  photo,
  className = '',
}: PaintSceneProps) {
  const still = useStillMotion();
  const id = `paint-${useId().replace(/:/g, '')}`;
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const finished = p >= 1;
  const palette = paletteOf(colors);
  const n = palette.length;
  const fills = palette.map((_, i) => canFill(p, i, n));
  const full = fills.filter((f) => f >= 1).length;
  const pouring = finished ? -1 : fills.findIndex((f) => f > 0 && f < 1);
  const act = paintAct(p);
  const pourColor = pouring >= 0 ? palette[pouring] : undefined;
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;
  const pip = accent === 'coral' ? 'violet' : 'coral';

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="paint-scene"
      data-act={act}
      data-full={full}
      data-cans={n}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={`${id}-pic`}>
              <rect width={PIC.w} height={PIC.h} rx={2} />
            </clipPath>
            {palette.map((_, i) => (
              <clipPath key={i} id={`${id}-can-${i}`}>
                <rect x={-CAN.w / 2 + 1.2} y={1.5} width={CAN.w - 2.4} height={CAN.h - 2.7} />
              </clipPath>
            ))}
          </defs>

          <g data-part="paint-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* Easel and floor. */}
            <path
              d={`M${PIC.x + 12} ${PIC.y + PIC.h} L${PIC.x + 2} ${FLOOR_Y - 26} M${PIC.x + PIC.w - 12} ${PIC.y + PIC.h} L${PIC.x + PIC.w - 2} ${FLOOR_Y - 26}`}
              stroke="#8a6a52"
              strokeWidth={3}
              strokeLinecap="round"
            />
            <rect x={160} y={FLOOR_Y} width={136} height={3} rx={1.5} fill="#4b4466" />

            {/* The photo, with the colours it gives up dotted along its bottom edge. */}
            <g transform={`translate(${PIC.x} ${PIC.y})`} data-part="photo">
              <rect
                x={-2.5}
                y={-2.5}
                width={PIC.w + 5}
                height={PIC.h + 5}
                rx={3}
                fill="#f5f3ff"
                stroke={edge}
                strokeOpacity={0.3}
              />
              <g clipPath={`url(#${id}-pic)`}>
                {photo ? (
                  <image
                    href={photo}
                    width={PIC.w}
                    height={PIC.h}
                    preserveAspectRatio="xMidYMid slice"
                  />
                ) : (
                  <Landscape w={PIC.w} h={PIC.h} />
                )}
              </g>
            </g>

            {/* A drop of the colour being poured falls from the photo into its can. */}
            {pourColor && !still ? (
              <motion.circle
                key={pouring}
                data-part="drop"
                r={2.6}
                fill={pourColor}
                stroke={edge}
                strokeOpacity={0.25}
                strokeWidth={0.5}
                initial={{ cx: PIC.x + PIC.w / 2, cy: PIC.y + PIC.h, opacity: 0 }}
                animate={{
                  cx: [PIC.x + PIC.w / 2, canX(pouring, n)],
                  cy: [PIC.y + PIC.h, CAN.top + 2],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{ duration: 0.75, repeat: Infinity, repeatDelay: 0.15, ease: 'easeIn' }}
              />
            ) : null}

            {/* The cans: each fills with one colour of the palette. */}
            {palette.map((color, i) => {
              const fill = fills[i] ?? 0;
              const x = canX(i, n);
              const level = (CAN.h - 3) * fill;
              return (
                <g
                  key={i}
                  transform={`translate(${x} ${CAN.top})`}
                  data-part="can"
                  data-fill={fill.toFixed(2)}
                >
                  <path
                    d={`M${-CAN.w / 2} 0 h${CAN.w} v${CAN.h - 1.5} q0 1.5 -1.5 1.5 h${-CAN.w + 3} q-1.5 0 -1.5 -1.5 Z`}
                    fill="#dcd8ee"
                    stroke={edge}
                    strokeOpacity={0.35}
                    strokeWidth={0.6}
                  />
                  <g clipPath={`url(#${id}-can-${i})`}>
                    <motion.rect
                      x={-CAN.w / 2}
                      width={CAN.w}
                      height={CAN.h}
                      fill={color}
                      initial={false}
                      animate={{ y: CAN.h - 1.2 - level }}
                      transition={
                        still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 18 }
                      }
                    />
                  </g>
                  <rect
                    x={-CAN.w / 2 - 0.8}
                    y={-1.4}
                    width={CAN.w + 1.6}
                    height={2.4}
                    rx={1.2}
                    fill="#a9a3c7"
                  />
                  {/* A lid on the full ones. */}
                  {fill >= 1 ? (
                    <motion.rect
                      data-part="lid"
                      x={-CAN.w / 2 - 1}
                      y={-3.4}
                      width={CAN.w + 2}
                      height={2.6}
                      rx={1.3}
                      fill={color}
                      stroke={edge}
                      strokeOpacity={0.35}
                      strokeWidth={0.5}
                      initial={still ? false : { y: -14, opacity: 0 }}
                      animate={{ y: -3.4, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 14 }}
                    />
                  ) : null}
                  <path
                    d={`M${-CAN.w / 2 + 2} 2.5 v${CAN.h - 6}`}
                    stroke="#fff"
                    strokeOpacity={0.45}
                    strokeWidth={1}
                    strokeLinecap="round"
                  />
                </g>
              );
            })}

            {/* Pip tips a big bucket in time with each pour. */}
            {!finished ? (
              <motion.g
                data-part="bucket"
                initial={false}
                animate={still || pouring < 0 ? { rotate: 0 } : { rotate: [0, -24, -18, -24, 0] }}
                transition={{ duration: 1.6, repeat: still || pouring < 0 ? 0 : Infinity }}
                style={{ transformBox: 'view-box', transformOrigin: '150px 102px' }}
              >
                <path d="M141 92 q9 -9 18 0" fill="none" stroke="#6c6590" strokeWidth={1.4} />
                <path
                  d="M140 94 h20 l-2.5 17 h-15 Z"
                  fill="#c8c2e4"
                  stroke={edge}
                  strokeOpacity={0.4}
                  strokeWidth={0.7}
                />
                <path d="M141 97 h18" stroke={pourColor ?? palette[0]} strokeWidth={3} />
                <path d="M143 104 h14" stroke="#fff" strokeOpacity={0.4} strokeWidth={1} />
              </motion.g>
            ) : null}
          </g>

          {/* The helper carries a lid from the stack to the cans. */}
          <Shuttle
            job="carry"
            from={CANS_FROM - 2}
            to={CANS_TO - 10}
            rest={CANS_FROM + 4}
            y={FLOOR_Y - 34}
            cycle={2.1}
            color={accent === 'mint' ? 'sky' : 'mint'}
            working={!finished}
            still={still}
            hopping={!still && finished}
            load={
              <rect
                x={-8}
                y={-1.5}
                width={16}
                height={3}
                rx={1.5}
                fill={palette[Math.min(full, n - 1)] ?? '#a9a3c7'}
                stroke={edge}
                strokeOpacity={0.3}
                strokeWidth={0.5}
              />
            }
          />

          {/* Finale: a fan of paint chips in the palette's own colours (the 3D Pip holds its own). */}
          {finished && !ghost ? (
            <g data-part="chips" transform={`translate(${PIC.x + PIC.w / 2} 118)`}>
              {palette.map((color, i) => {
                const turn = n <= 1 ? 0 : -42 + (84 * i) / (n - 1);
                return (
                  <motion.g
                    key={i}
                    initial={still ? false : { rotate: 0, opacity: 0, y: 14 }}
                    animate={{ rotate: turn, opacity: 1, y: 0 }}
                    transition={
                      still
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 160, damping: 15, delay: 0.08 * i }
                    }
                    style={{
                      transformBox: 'view-box',
                      transformOrigin: `${PIC.x + PIC.w / 2}px 118px`,
                    }}
                  >
                    <rect
                      x={-5}
                      y={-44}
                      width={10}
                      height={44}
                      rx={2}
                      fill="#fff"
                      stroke={edge}
                      strokeOpacity={0.3}
                      strokeWidth={0.5}
                    />
                    <rect x={-4} y={-43} width={8} height={30} rx={1.4} fill={color} />
                  </motion.g>
                );
              })}
              <circle r={2.4} fill={edge} />
            </g>
          ) : null}

          {finished && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: 180, y: 50 },
                { x: 282, y: 46 },
                { x: 276, y: 112 },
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
          kind="palette"
          width={W}
          height={H}
          progress={p}
          pip={pip}
          accent={accent}
          thumbs={photo ? [photo] : []}
          colors={palette}
        />
      </With3DHelpers>
    </div>
  );
}
