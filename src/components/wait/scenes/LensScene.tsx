import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Shuttle } from './Shuttle';
import { PageFace } from './PageFace';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import {
  LINE_COUNT,
  READING,
  WORDS,
  letterCounts,
  lensAct,
  lineDone,
  linesAt,
} from './pilots/lensPlan';

/** Props for the Image to text tool's wait scene. */
export interface LensSceneProps {
  /** Overall progress, 0 to 1. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The visitor's own photo. */
  thumb?: string;
  /** Extra classes for the scene's box. */
  className?: string;
}

/* Same coordinate space as Pip (left 160 of 300 units, full height). */
const W = 300;
const H = 180;
const FLOOR_Y = 166;
const PHOTO = { x: 176, y: 31, w: 98, h: 64 };
/** Where the writing is on the photo. */
const ROWS = [
  { y: PHOTO.y + 14, x: PHOTO.x + 14, w: 72 },
  { y: PHOTO.y + 30, x: PHOTO.x + 14, w: 78 },
  { y: PHOTO.y + 46, x: PHOTO.x + 14, w: 58 },
];
const BOOK = { x: 186, y: 112, w: 82, h: 50 };
const PAW = { x: 141, y: 120 };
const LENS_R = 21;
/** Where the helper carries its tiles while the 3D Pip plays: along the crate's right end. */
const HELPER_3D = { from: 298, to: 282, rest: 292, y: 136 };

const edge = '#3b3358';
const INK = '#2a2140';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Image to text story in three acts, tied to real progress. Read: Pip slides a
 * big magnifying glass along the writing on a photo; each letter it passes
 * wakes up, hops out of the glass and lands in a notebook, a little crooked.
 * Tidy: the letters straighten up and an underline is drawn. Finale: sparkles
 * and the helper hops. Reduced motion: letters simply appear in the notebook.
 */
export function LensScene({ progress, accent = 'coral', thumb, className = '' }: LensSceneProps) {
  const still = useStillMotion();
  const uid = useId().replace(/:/g, '');
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const act = lensAct(p);
  const tidy = act !== 'read';
  const at = linesAt(p);
  const row = Math.min(LINE_COUNT - 1, Math.floor(at));
  const done = (i: number) => lineDone(p, i);
  const pip = accent === 'violet' ? 'coral' : 'violet';
  const letters = letterCounts(p);
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;

  const spot = (i: number, t: number) => {
    const r = ROWS[i] ?? { x: 0, y: 0, w: 0 };
    return { x: r.x + r.w * t, y: r.y + 3 };
  };
  const move = clamp01((at - row - READING) / (1 - READING));
  const here = spot(row, done(row));
  const next = row < LINE_COUNT - 1 ? spot(row + 1, 0) : here;
  const lens =
    act === 'read'
      ? { x: mix(here.x, next.x, move), y: mix(here.y, next.y, move) }
      : { x: 160, y: 84 };
  // The handle runs from the rim of the glass to Pip's paw.
  const dx = PAW.x - lens.x;
  const dy = PAW.y - lens.y;
  const reach = Math.hypot(dx, dy) || 1;
  const rim = { x: lens.x + (dx / reach) * LENS_R, y: lens.y + (dy / reach) * LENS_R };
  const focus = WORDS[row]?.[Math.min(letters[row] ?? 0, (WORDS[row]?.length ?? 1) - 1)] ?? '';

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="lens-scene"
      data-act={act}
      data-letters={letters.reduce((s, n) => s + n, 0)}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <Pip
          pose={act === 'finale' ? 'celebrate' : 'hold'}
          accent={pip}
          className={`absolute top-0 left-0 h-full transition-opacity duration-300 ${ghost ? 'opacity-0' : ''}`}
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
          overflow="visible"
        >
          <defs>
            <clipPath id={`glass-${uid}`}>
              <circle cx={lens.x} cy={lens.y} r={LENS_R} />
            </clipPath>
          </defs>

          <g data-part="lens-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* The photo, taped up by its corners. */}
            <g transform={`rotate(2 ${PHOTO.x + PHOTO.w / 2} ${PHOTO.y + PHOTO.h / 2})`}>
              <rect
                x={PHOTO.x - 5}
                y={PHOTO.y - 5}
                width={PHOTO.w + 10}
                height={PHOTO.h + 10}
                fill="#fffdf7"
                stroke={edge}
                strokeOpacity={0.45}
                strokeWidth={0.7}
              />
              <rect
                x={PHOTO.x}
                y={PHOTO.y}
                width={PHOTO.w}
                height={PHOTO.h}
                fill={`color-mix(in srgb, var(--${accent}) 16%, #f5efe2)`}
              />
              {thumb ? (
                <g opacity={0.55}>
                  <PageFace
                    x={PHOTO.x}
                    y={PHOTO.y}
                    w={PHOTO.w}
                    h={PHOTO.h}
                    href={thumb}
                    accent={accent}
                    clip={`face-${uid}`}
                  />
                </g>
              ) : null}
              {ROWS.map((r, i) => (
                <g key={r.y}>
                  <rect
                    x={r.x}
                    y={r.y}
                    width={r.w}
                    height={6}
                    rx={3}
                    fill="#fffdf7"
                    opacity={0.75}
                  />
                  <rect
                    x={r.x}
                    y={r.y}
                    width={r.w}
                    height={6}
                    rx={3}
                    fill="#8f86ab"
                    opacity={0.7}
                  />
                  <rect
                    data-part="read"
                    x={r.x}
                    y={r.y}
                    width={r.w * done(i)}
                    height={6}
                    rx={3}
                    fill={`var(--${accent})`}
                  />
                </g>
              ))}
              {[
                [PHOTO.x - 6, PHOTO.y - 4, -38],
                [PHOTO.x + PHOTO.w + 6, PHOTO.y - 4, 38],
              ].map(([x, y, r]) => (
                <rect
                  key={x}
                  x={-11}
                  y={-4}
                  width={22}
                  height={8}
                  fill="#ffe3a3"
                  opacity={0.85}
                  transform={`translate(${x} ${y}) rotate(${r})`}
                />
              ))}
            </g>

            {/* The open notebook the letters land in. */}
            <g data-part="notebook">
              <path
                d={`M${BOOK.x - 6} ${FLOOR_Y} L${BOOK.x} ${BOOK.y - 4} H${BOOK.x + BOOK.w} L${BOOK.x + BOOK.w + 6} ${FLOOR_Y} Z`}
                fill={`color-mix(in srgb, var(--${pip}) 70%, #1b1033)`}
                stroke={edge}
                strokeWidth={0.8}
                strokeLinejoin="round"
              />
              <path
                d={`M${BOOK.x - 1} ${FLOOR_Y - 4} L${BOOK.x + 4} ${BOOK.y} H${BOOK.x + BOOK.w - 4} L${BOOK.x + BOOK.w + 1} ${FLOOR_Y - 4} Z`}
                fill="#fffdf7"
              />
              {Array.from({ length: 6 }, (_, i) => (
                <path
                  key={i}
                  d={`M${BOOK.x + 12 + i * 11.6} ${BOOK.y - 8} v8`}
                  stroke="#c9c4da"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              ))}
              {WORDS.map((text, i) => (
                <g key={text}>
                  <path
                    d={`M${BOOK.x + 4} ${BOOK.y + 16 + i * 14} h${BOOK.w - 8}`}
                    stroke="#cfe3f5"
                    strokeWidth={0.8}
                  />
                  {[...text].map((ch, k) => {
                    const on = k < (letters[i] ?? 0);
                    if (!on || ch === ' ') return null;
                    const to = { x: BOOK.x + 11 + k * 6.3, y: BOOK.y + 14 + i * 14 };
                    const from = spot(i, k / text.length);
                    const tilt = ((k * 37 + i * 53) % 50) - 25;
                    return (
                      <motion.text
                        key={k}
                        data-part="letter"
                        fontSize={10.5}
                        textAnchor="middle"
                        fontWeight={700}
                        fill={k === 0 ? `var(--${accent})` : INK}
                        style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
                        initial={
                          still ? false : { x: from.x, y: from.y, scale: 2, rotate: -tilt * 4 }
                        }
                        animate={{ x: to.x, y: to.y, scale: 1, rotate: tidy || still ? 0 : tilt }}
                        transition={
                          still
                            ? { duration: 0 }
                            : {
                                type: 'spring',
                                stiffness: 130,
                                damping: 13,
                                delay: tidy ? k * 0.02 : 0,
                              }
                        }
                      >
                        {ch}
                      </motion.text>
                    );
                  })}
                </g>
              ))}
              <motion.path
                data-part="underline"
                d={`M${BOOK.x + 8} ${BOOK.y + 47.5} q 14 -3 26 0 t 26 -1`}
                fill="none"
                stroke={`var(--${accent})`}
                strokeWidth={2}
                strokeLinecap="round"
                initial={false}
                animate={{ pathLength: tidy ? 1 : 0, opacity: tidy ? 1 : 0 }}
                transition={still ? { duration: 0 } : { duration: 0.5, delay: tidy ? 0.3 : 0 }}
              />
            </g>

            {/* The magnifying glass: handle to the paw, one big letter in the glass. */}
            <g data-part="lens">
              <path
                d={`M${rim.x} ${rim.y} L${PAW.x} ${PAW.y}`}
                stroke="#6b4a36"
                strokeWidth={8}
                strokeLinecap="round"
              />
              <path
                d={`M${rim.x} ${rim.y} L${mix(rim.x, PAW.x, 0.22)} ${mix(rim.y, PAW.y, 0.22)}`}
                stroke="#ffc857"
                strokeWidth={9}
              />
              <circle cx={lens.x} cy={lens.y} r={LENS_R} fill="#f4fbff" opacity={0.93} />
              <g clipPath={`url(#glass-${uid})`}>
                {act === 'read' ? (
                  <text
                    data-part="focus"
                    x={lens.x}
                    y={lens.y + 10}
                    textAnchor="middle"
                    fontSize={30}
                    fontWeight={800}
                    fill={INK}
                  >
                    {focus}
                  </text>
                ) : (
                  <path
                    d={`M${lens.x - 9} ${lens.y} l7 7 l12 -14`}
                    fill="none"
                    stroke={`var(--${accent})`}
                    strokeWidth={5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                <path
                  d={`M${lens.x - 16} ${lens.y - 4} a17 17 0 0 1 12 -13`}
                  fill="none"
                  stroke="#fff"
                  strokeWidth={4}
                  strokeLinecap="round"
                />
              </g>
              <circle
                cx={lens.x}
                cy={lens.y}
                r={LENS_R}
                fill="none"
                stroke="#ffc857"
                strokeWidth={5}
              />
              <circle
                cx={lens.x}
                cy={lens.y}
                r={LENS_R + 2.6}
                fill="none"
                stroke={edge}
                strokeWidth={0.8}
              />
            </g>
            <ellipse
              cx={PAW.x}
              cy={PAW.y + 1}
              rx={7.5}
              ry={6.5}
              fill={`color-mix(in srgb, var(--${pip}) 72%, white)`}
              stroke={edge}
              strokeOpacity={0.4}
              strokeWidth={0.6}
              opacity={act === 'finale' ? 0 : 1}
            />
          </g>

          <motion.g
            initial={still ? false : { x: 30 }}
            animate={{ x: 0 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 16 }}
          >
            {/* The helper carries letter tiles over to the notebook, then cheers. */}
            <Shuttle
              key={ghost ? 'helper-3d' : 'helper-flat'}
              job="carry"
              from={ghost ? HELPER_3D.from : BOOK.x + BOOK.w + 24}
              to={ghost ? HELPER_3D.to : BOOK.x + BOOK.w + 4}
              rest={ghost ? HELPER_3D.rest : BOOK.x + BOOK.w + 16}
              y={ghost ? HELPER_3D.y : FLOOR_Y - 20}
              cycle={1.9}
              color={accent === 'mint' ? 'sky' : 'mint'}
              working={!tidy}
              still={still}
              hopping={!still && tidy}
              load={
                <g>
                  <rect
                    x={-5}
                    y={-5}
                    width={10}
                    height={10}
                    rx={1.5}
                    fill="#fbf9ff"
                    stroke={edge}
                    strokeWidth={0.6}
                  />
                  <text y={3} textAnchor="middle" fontSize={8} fontWeight={800} fill={INK}>
                    A
                  </text>
                </g>
              }
            />
          </motion.g>

          {act === 'finale' && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: BOOK.x - 8, y: BOOK.y - 4 },
                { x: PHOTO.x + PHOTO.w + 8, y: PHOTO.y + 50 },
                { x: PHOTO.x + 30, y: PHOTO.y - 12 },
              ]}
            />
          ) : null}
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="ocr"
          width={W}
          height={H}
          progress={p}
          pip={pip}
          accent={accent}
          thumbs={thumb ? [thumb] : []}
        />
      </With3DHelpers>
    </div>
  );
}
