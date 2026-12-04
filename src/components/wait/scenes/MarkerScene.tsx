import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Broom, Sheet, Shuttle } from './Shuttle';
import { PageFace } from './PageFace';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';

export interface MarkerSceneProps {
  /** Overall progress, 0 to 1. */
  progress: number;
  accent?: Accent;
  /** The user's first page, behind the lines. */
  thumb?: string;
  className?: string;
}

/* Same coordinate space as Pip (left 160 of 300 units, full height). */
const W = 300;
const H = 180;
const FLOOR_Y = 166;
const SHEET = { x: 188, y: 22, w: 92, h: 118 };
const LINE = { x: SHEET.x + 9, h: 12 };
/** The lines to black out: how far down the sheet and how long. */
const LINES = [
  { y: SHEET.y + 20, w: 70 },
  { y: SHEET.y + 46, w: 54 },
  { y: SHEET.y + 72, w: 66 },
  { y: SHEET.y + 96, w: 44 },
];
const PAW = { x: 141, y: 120 };
const MARK_END = 0.78;
const FRAME_END = 0.92;
/** Part of a line's time spent marking; the rest carries the marker on. */
const MARKING = 0.78;

const edge = '#3b3358';
const INK = '#0a0910';
const LETTERS = ['a', 'R', 'e', '7', 'n', 'S', 'o', '4'];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Redact story in three acts, tied to real progress. Mark: Pip swipes a fat
 * black marker over line after line, and the letters underneath really fall out
 * of the page into a bin. Frame: photo corners snap on, because the page is a
 * picture now, and a gloss runs over it. Meanwhile one helper sweeps stray
 * letters into the bin and another brings the next page up. Finale: the bin
 * lid tips shut and the helpers hop. Reduced motion: no falling letters or
 * gloss.
 */
export function MarkerScene({
  progress,
  accent = 'violet',
  thumb,
  className = '',
}: MarkerSceneProps) {
  const still = useStillMotion();
  const uid = useId().replace(/:/g, '');
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const act = p >= 1 ? 'finale' : p >= MARK_END ? 'frame' : 'mark';
  const framed = p >= MARK_END;
  const at = clamp01(p / MARK_END) * LINES.length;
  const row = Math.min(LINES.length - 1, Math.floor(at));
  const done = (i: number) => clamp01((at - i) / MARKING);
  const marked = LINES.filter((_, i) => done(i) >= 1).length;
  const marking = !still && act === 'mark' && done(row) > 0 && done(row) < 1;
  const pip = accent === 'violet' ? 'coral' : 'violet';

  const tipAt = (i: number, t: number) => {
    const line = LINES[i] ?? { y: 0, w: 0 };
    return { x: LINE.x + line.w * t, y: line.y + LINE.h / 2 };
  };
  const share = at - row;
  const move = clamp01((share - MARKING) / (1 - MARKING));
  const here = tipAt(row, done(row));
  const next = row < LINES.length - 1 ? tipAt(row + 1, 0) : here;
  const tip =
    act === 'mark'
      ? {
          x: mix(here.x, next.x, move),
          y: mix(here.y, next.y, move) - Math.sin(move * Math.PI) * 8,
        }
      : { x: 174, y: 84 };
  const turn = (Math.atan2(PAW.y - tip.y, PAW.x - tip.x) * 180) / Math.PI;
  const bin = { x: SHEET.x + 34, y: FLOOR_Y };

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="marker-scene"
      data-act={act}
      data-marked={marked}
      data-framed={framed}
    >
      <With3DHelpers width={W} height={H}>
        <Pip
          pose={act === 'finale' ? 'celebrate' : 'hold'}
          accent={pip}
          className="absolute top-0 left-0 h-full"
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
          overflow="visible"
        >
          <defs>
            <clipPath id={`sheet-${uid}`}>
              <rect x={SHEET.x} y={SHEET.y} width={SHEET.w} height={SHEET.h} />
            </clipPath>
            <linearGradient id={`gloss-${uid}`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Easel: two legs, a ledge. */}
          <path
            d={`M${SHEET.x + 14} ${SHEET.y - 8} L${SHEET.x - 4} ${FLOOR_Y} M${SHEET.x + SHEET.w - 14} ${SHEET.y - 8} L${SHEET.x + SHEET.w + 4} ${FLOOR_Y}`}
            stroke="#8a6a4f"
            strokeWidth={5}
            strokeLinecap="round"
          />
          <rect
            x={SHEET.x - 8}
            y={SHEET.y + SHEET.h}
            width={SHEET.w + 16}
            height={6}
            rx={2}
            fill="#8a6a4f"
            stroke={edge}
            strokeWidth={0.7}
          />

          <motion.g
            data-part="sheet"
            style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
            initial={false}
            animate={still || !framed ? { rotate: 0 } : { rotate: [0, -2.2, 1.4, 0] }}
            transition={{ duration: 0.5 }}
          >
            <rect
              x={SHEET.x}
              y={SHEET.y}
              width={SHEET.w}
              height={SHEET.h}
              fill="#fffdf7"
              stroke={edge}
              strokeOpacity={0.45}
              strokeWidth={0.7}
            />
            <g opacity={thumb ? 0.3 : 0.45}>
              <PageFace
                x={SHEET.x + 2}
                y={SHEET.y + 2}
                w={SHEET.w - 4}
                h={thumb ? SHEET.h - 4 : 14}
                href={thumb}
                accent={accent}
                clip={`face-${uid}`}
              />
            </g>
            {LINES.map((line, i) => (
              <g key={line.y} data-part="line" data-done={done(i) >= 1}>
                {/* The words, taken away from the left as the marker passes. */}
                {Array.from({ length: 4 }, (_, k) => {
                  const w = line.w / 4 - 3;
                  const x = LINE.x + k * (line.w / 4) + 1;
                  return (
                    <rect
                      key={k}
                      x={x}
                      y={line.y + 3.5}
                      width={w}
                      height={5}
                      rx={2}
                      fill="#8f86ab"
                      opacity={done(i) > (k + 0.5) / 4 ? 0 : 1}
                    />
                  );
                })}
                <path
                  data-part="ink"
                  d={`M${LINE.x} ${line.y + LINE.h / 2} h${line.w}`}
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - done(i)}
                  opacity={done(i) > 0 ? 1 : 0}
                  stroke={INK}
                  strokeWidth={LINE.h}
                />
              </g>
            ))}
            {/* A picture now: photo corners and a run of gloss. */}
            {[
              { x: SHEET.x, y: SHEET.y, d: 'M-4 13 V-4 H13 Z' },
              { x: SHEET.x + SHEET.w, y: SHEET.y, d: 'M4 13 V-4 H-13 Z' },
              { x: SHEET.x, y: SHEET.y + SHEET.h, d: 'M-4 -13 V4 H13 Z' },
              { x: SHEET.x + SHEET.w, y: SHEET.y + SHEET.h, d: 'M4 -13 V4 H-13 Z' },
            ].map((c, i) => (
              <g key={c.d} transform={`translate(${c.x} ${c.y})`}>
                <motion.path
                  data-part="corner"
                  d={c.d}
                  fill={`var(--${accent})`}
                  stroke={edge}
                  strokeWidth={0.6}
                  initial={false}
                  animate={{ scale: framed ? 1 : 0, opacity: framed ? 1 : 0 }}
                  transition={
                    still
                      ? { duration: 0 }
                      : {
                          type: 'spring',
                          stiffness: 420,
                          damping: 17,
                          delay: framed ? i * 0.09 : 0,
                        }
                  }
                />
              </g>
            ))}
            {framed && !still ? (
              <g clipPath={`url(#sheet-${uid})`}>
                <motion.rect
                  data-part="gloss"
                  y={SHEET.y - 20}
                  width={30}
                  height={SHEET.h + 40}
                  fill={`url(#gloss-${uid})`}
                  transform="skewX(-14)"
                  initial={{ x: SHEET.x - 30 }}
                  animate={{ x: SHEET.x + SHEET.w + 70 }}
                  transition={{ duration: 0.8, delay: 0.35, ease: 'easeInOut' }}
                />
              </g>
            ) : null}
          </motion.g>

          {/* Letters drop out of the line being covered. */}
          {marking
            ? LETTERS.slice(0, 4).map((_, k) => {
                const line = LINES[row] ?? { y: 0, w: 0 };
                const spot = (k + 0.5) / 4;
                if (done(row) <= spot) return null;
                return (
                  <motion.text
                    key={`${row}-${k}`}
                    data-part="letter"
                    fontSize={10}
                    fontWeight={700}
                    fill={`var(--${accent})`}
                    initial={{ x: LINE.x + line.w * spot, y: line.y + 10, opacity: 1, rotate: 0 }}
                    animate={{
                      x: bin.x + 6 + k * 3,
                      y: bin.y - 6,
                      opacity: [1, 1, 0],
                      rotate: k % 2 ? 160 : -140,
                    }}
                    transition={{ duration: 0.75, ease: [0.5, 0, 0.9, 0.6] }}
                  >
                    {LETTERS[(row * 3 + k) % LETTERS.length]}
                  </motion.text>
                );
              })
            : null}

          {/* The bin, in front of the easel. */}
          <g data-part="bin" transform={`translate(${bin.x} ${bin.y})`}>
            <path
              d="M0 -22 H26 L23.5 0 H2.5 Z"
              fill="#6c6590"
              stroke={edge}
              strokeWidth={0.8}
              strokeLinejoin="round"
            />
            <path d="M8 -17 l1 12 M13 -17 v12 M18 -17 l-1 12" stroke="#4b4466" strokeWidth={1.4} />
            <motion.rect
              x={-2}
              y={-25}
              width={30}
              height={4}
              rx={2}
              fill="#c9c4da"
              stroke={edge}
              strokeWidth={0.7}
              initial={false}
              animate={{ rotate: p >= FRAME_END ? 0 : -42 }}
              style={{ transformBox: 'fill-box', transformOrigin: '0% 100%' }}
              transition={still ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 16 }}
            />
          </g>

          {/* The fat marker: felt on the line, Pip's paw round the barrel. */}
          <g
            data-part="marker"
            data-marking={marking}
            transform={`translate(${tip.x.toFixed(2)} ${tip.y.toFixed(2)}) rotate(${turn.toFixed(2)})`}
          >
            <path d="M-2 -5 L9 -7 V7 L2 5 Z" fill={INK} />
            <path d="M8 -8 L18 -10 V10 L8 8 Z" fill="#c9c4da" stroke={edge} strokeWidth={0.7} />
            <rect x={18} y={-11} width={62} height={22} rx={4} fill="#26222f" />
            <rect x={18} y={-11} width={62} height={7} rx={3.5} fill="#fff" opacity={0.18} />
            <rect x={34} y={-11} width={22} height={22} fill={`var(--${accent})`} />
            <path d="M38 -3 h14 M38 3 h9" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />
            <rect x={80} y={-9} width={8} height={18} rx={3} fill="#0a0910" />
            <rect
              x={18}
              y={-11}
              width={62}
              height={22}
              rx={4}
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

          {/* Two helpers: one sweeps the fallen letters into the bin, one brings the next page up. */}
          <motion.g
            initial={still ? false : { x: 40 }}
            animate={{ x: 0 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 16 }}
          >
            <Shuttle
              job="sweep"
              from={bin.x + 50}
              to={bin.x + 32}
              rest={bin.x + 44}
              y={FLOOR_Y - 20}
              cycle={1.6}
              color={accent === 'mint' ? 'sky' : 'mint'}
              working={act === 'mark'}
              still={still}
              hopping={!still && act !== 'mark'}
              tool={<Broom />}
            />
            <Shuttle
              job="feed"
              from={W + 4}
              to={SHEET.x + SHEET.w + 2}
              rest={SHEET.x + SHEET.w + 10}
              y={FLOOR_Y - 20}
              cycle={2.8}
              delay={0.6}
              color={accent === 'sunshine' ? 'coral' : 'sunshine'}
              working={act === 'mark'}
              still={still}
              hopping={!still && act === 'finale'}
              load={<Sheet />}
            />
          </motion.g>
          {/* Scraps pushed along the floor ahead of the broom. */}
          {marking
            ? [0, 1].map((k) => (
                <motion.text
                  key={k}
                  data-part="scrap-swept"
                  x={bin.x + 44}
                  y={FLOOR_Y - 1}
                  fontSize={6}
                  fontWeight={700}
                  fill={`var(--${accent})`}
                  animate={{ x: [0, -14, -18], opacity: [0, 1, 0] }}
                  transition={{ duration: 1.6, delay: k * 0.8, repeat: Infinity, ease: 'easeOut' }}
                >
                  {LETTERS[k + 4]}
                </motion.text>
              ))
            : null}

          {act === 'finale' ? (
            <Sparkles
              still={still}
              points={[
                { x: SHEET.x - 6, y: SHEET.y + 4 },
                { x: SHEET.x + SHEET.w + 8, y: SHEET.y + 34 },
                { x: SHEET.x + 30, y: SHEET.y - 10 },
              ]}
            />
          ) : null}
        </svg>
      </With3DHelpers>
    </div>
  );
}
