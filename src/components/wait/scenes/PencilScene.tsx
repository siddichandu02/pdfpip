import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Broom, Shuttle } from './Shuttle';
import { PageFace } from './PageFace';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import {
  PENCIL_H,
  PENCIL_W,
  ROW_COUNT,
  WRITING,
  pencilAct,
  rowDone,
  rowsAt,
  writtenCount,
} from './pilots/pencilPlan';

/** Props for the Fill form tool's wait scene. */
export interface PencilSceneProps {
  /** Overall progress, 0 to 1. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The user's first page, behind the form rows. */
  thumb?: string;
  /** Locking the answers in: the field boxes melt into the paper at the end. */
  flatten?: boolean;
  /** Extra classes for the scene's box. */
  className?: string;
}

/* Same coordinate space as Pip (left 160 of 300 units, full height). */
const W = PENCIL_W;
const H = PENCIL_H;
const TABLE_Y = 158;
const BOARD = { x: 186, y: 26, w: 94, h: 130 };
const SHEET = { x: BOARD.x + 6, y: BOARD.y + 12, w: BOARD.w - 12, h: BOARD.h - 18 };
const FIELD = { x: SHEET.x + 7, w: SHEET.w - 14, h: 13 };
/** Where the rows of the form start; the last one is a pair of tick boxes. */
const ROWS = [48, 70, 92, 116].map((dy) => BOARD.y + dy - 18);
const PAW = { x: 141, y: 120 };
/** Where the helper sweeps while the 3D table is up: the shavings round the sharpener. */
const HELPER_3D = { from: 292, to: 270, rest: 288, y: 152 };

const edge = '#3b3358';
const INK = '#2b2440';
const WOOD = '#8a6a4f';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A handwritten-looking line; each row gets its own wobble and length. */
function scribble(row: number) {
  const y = (ROWS[row] ?? 0) + FIELD.h - 4;
  const waves = [7, 5, 6][row] ?? 6;
  const step = (FIELD.w - 10) / 7;
  let d = `M${FIELD.x + 4} ${y}`;
  for (let i = 0; i < waves; i++) {
    const up = [6, 4, 7.5, 4.5, 6.5, 4, 7][(i + row * 2) % 7] ?? 5;
    d += ` q${step * 0.3} ${-up} ${step * 0.55} 0 t${step * 0.45} 0`;
  }
  return { d, end: FIELD.x + 4 + step * waves, y };
}

/**
 * Fill form story in three acts, tied to real progress. Write: the form stands
 * on a clipboard and Pip works down it with a pencil longer than Pip is tall,
 * one line of handwriting per row. Tick: the last row gets its box ticked.
 * Press: the helper hops onto the clipboard; when the answers are being locked
 * in, the field boxes melt away and only the writing stays. Reduced motion: no
 * wiggle, the lines are simply there. With WebGL a 3D Pip plays the same story
 * at a writing table (pilots/pencil3d.ts) and the flat drawing steps aside.
 */
export function PencilScene({
  progress,
  accent = 'coral',
  thumb,
  flatten = false,
  className = '',
}: PencilSceneProps) {
  const still = useStillMotion();
  const clip = `pencil-${useId().replace(/:/g, '')}`;
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const act = pencilAct(p);
  const at = rowsAt(p);
  const row = Math.min(ROW_COUNT - 1, Math.floor(at));
  const done = (i: number) => rowDone(p, i);
  const written = writtenCount(p);
  const writing = !still && act === 'write' && done(row) < 1;
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const flat = flatten && act !== 'write';
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;

  // The pencil tip rides the line being written, then travels to the next row.
  const tipAt = (i: number, t: number) => {
    if (i >= 3) {
      const y = ROWS[3] ?? 0;
      return t < 0.4
        ? { x: FIELD.x + 2 + t * 7, y: y + 6 + t * 10 }
        : { x: FIELD.x + 5 + (t - 0.4) * 12, y: y + 10 - (t - 0.4) * 12 };
    }
    const line = scribble(i);
    return { x: mix(FIELD.x + 4, line.end, t), y: line.y };
  };
  const share = at - row;
  const move = clamp01((share - WRITING) / (1 - WRITING));
  const here = tipAt(row, done(row));
  const next = row < ROWS.length - 1 ? tipAt(row + 1, 0) : here;
  const tip =
    act === 'write'
      ? {
          x: mix(here.x, next.x, move),
          y: mix(here.y, next.y, move) - Math.sin(move * Math.PI) * 6,
        }
      : { x: 178, y: 78 };
  const turn = (Math.atan2(PAW.y - tip.y, PAW.x - tip.x) * 180) / Math.PI;

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="pencil-scene"
      data-act={act}
      data-written={written}
      data-flat={flat}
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
          <g data-part="pencil-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* Table and the clipboard's little stand. */}
            <rect x={172} y={TABLE_Y} width={124} height={8} rx={3} fill="#4b4466" />
            <rect x={172} y={TABLE_Y} width={124} height={2.5} rx={1.2} fill="#6c6590" />
            <path d={`M${BOARD.x + 14} ${TABLE_Y} l8 -12 h50 l8 12 z`} fill="#6c6590" />

            <motion.g
              data-part="clipboard"
              animate={still || act !== 'press' ? { y: 0 } : { y: [0, 2.5, 0] }}
              transition={{ duration: 0.4, delay: 0.25 }}
            >
              <rect
                x={BOARD.x}
                y={BOARD.y}
                width={BOARD.w}
                height={BOARD.h}
                rx={6}
                fill={WOOD}
                stroke={edge}
                strokeWidth={0.8}
              />
              <rect
                x={BOARD.x + 2}
                y={BOARD.y + 2}
                width={BOARD.w - 4}
                height={3}
                rx={1.5}
                fill="#fff"
                opacity={0.16}
              />
              <rect
                x={SHEET.x}
                y={SHEET.y}
                width={SHEET.w}
                height={SHEET.h}
                rx={2}
                fill="#fffdf7"
                stroke={edge}
                strokeOpacity={0.35}
                strokeWidth={0.6}
              />
              <g opacity={thumb ? 0.22 : 0.5}>
                <PageFace
                  x={SHEET.x + 2}
                  y={SHEET.y + 2}
                  w={SHEET.w - 4}
                  h={thumb ? SHEET.h - 4 : 16}
                  href={thumb}
                  accent={accent}
                  clip={clip}
                />
              </g>
              {/* Clip. */}
              <path
                d={`M${BOARD.x + 32} ${BOARD.y + 14} v-8 a5 5 0 0 1 5 -5 h3 a7 7 0 0 1 14 0 h3 a5 5 0 0 1 5 5 v8 z`}
                fill="#c9c4da"
                stroke={edge}
                strokeWidth={0.8}
              />
              <circle cx={BOARD.x + BOARD.w / 2} cy={BOARD.y + 1} r={2} fill={WOOD} />

              {/* The rows: a tinted field each, then the writing on top. */}
              {ROWS.slice(0, 3).map((y, i) => {
                const line = scribble(i);
                return (
                  <g key={y} data-part="row" data-done={done(i) >= 1}>
                    <motion.rect
                      data-part="field-box"
                      x={FIELD.x}
                      y={y}
                      width={FIELD.w}
                      height={FIELD.h}
                      rx={2}
                      fill={`color-mix(in srgb, var(--${accent}) 26%, #fffdf7)`}
                      stroke={`var(--${accent})`}
                      strokeWidth={0.7}
                      initial={false}
                      animate={{ opacity: flat ? 0 : 1 }}
                      transition={{ duration: still ? 0 : 0.5, delay: still ? 0 : 0.25 + i * 0.08 }}
                    />
                    <path
                      d={line.d}
                      pathLength={1}
                      strokeDasharray={1}
                      strokeDashoffset={1 - done(i)}
                      opacity={done(i) > 0 ? 1 : 0}
                      stroke={INK}
                      strokeWidth={1.7}
                      strokeLinecap="round"
                      fill="none"
                    />
                  </g>
                );
              })}
              {[0, 1].map((i) => (
                <g key={i} data-part="tick-row">
                  <motion.rect
                    x={FIELD.x + i * 36}
                    y={ROWS[3]}
                    width={12}
                    height={12}
                    rx={2.5}
                    fill={`color-mix(in srgb, var(--${accent}) 26%, #fffdf7)`}
                    stroke={`var(--${accent})`}
                    strokeWidth={0.8}
                    initial={false}
                    animate={{ fillOpacity: flat ? 0 : 1 }}
                    transition={{ duration: still ? 0 : 0.5 }}
                  />
                  <rect
                    x={FIELD.x + 15 + i * 36}
                    y={(ROWS[3] ?? 0) + 4.5}
                    width={i ? 14 : 16}
                    height={3}
                    rx={1.5}
                    fill="#cfc8e0"
                  />
                </g>
              ))}
              <path
                data-part="tick"
                d={`M${FIELD.x + 2} ${(ROWS[3] ?? 0) + 6} l3.2 4 l7.5 -9`}
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - done(3)}
                opacity={done(3) > 0 ? 1 : 0}
                stroke={INK}
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </motion.g>

            {/* The giant pencil: its tip is on the line, Pip's paw is round its middle. */}
            <g
              data-part="pencil"
              data-writing={writing}
              transform={`translate(${tip.x.toFixed(2)} ${tip.y.toFixed(2)}) rotate(${turn.toFixed(2)})`}
            >
              <motion.g
                animate={writing ? { y: [0, -1.4, 0.8, 0], rotate: [0, 1.6, -1.2, 0] } : { y: 0 }}
                transition={writing ? { duration: 0.34, repeat: Infinity } : { duration: 0.2 }}
                style={{ originX: '0px', originY: '0px' }}
              >
                <path d="M0 0 L13 -6 V6 Z" fill="#f3d9b1" stroke={edge} strokeWidth={0.6} />
                <path d="M0 0 L5 -2.3 V2.3 Z" fill={INK} />
                <rect x={13} y={-6} width={84} height={12} fill={`var(--${accent})`} />
                <rect x={13} y={-6} width={84} height={4} fill="#fff" opacity={0.28} />
                <rect x={13} y={2} width={84} height={4} fill="#1b1033" opacity={0.2} />
                <rect x={97} y={-6.4} width={8} height={12.8} fill="#c9c4da" />
                <path d="M99.5 -6.4 v12.8 M102.5 -6.4 v12.8" stroke="#8d86a8" strokeWidth={0.8} />
                <path d="M105 -6 h6 a6 6 0 0 1 0 12 h-6 z" fill="#ff9fb3" />
                <rect
                  x={13}
                  y={-6}
                  width={92}
                  height={12}
                  fill="none"
                  stroke={edge}
                  strokeWidth={0.7}
                />
              </motion.g>
            </g>
            {/* Paw over the pencil. */}
            <ellipse
              cx={PAW.x}
              cy={PAW.y + 1}
              rx={7}
              ry={6}
              fill={`color-mix(in srgb, var(--${pip}) 72%, white)`}
              stroke={edge}
              strokeOpacity={0.4}
              strokeWidth={0.6}
              opacity={act === 'finale' ? 0 : 1}
            />
          </g>

          {/* The helper sweeps eraser crumbs off the table, then hops on top to press. */}
          <motion.g
            initial={still ? false : { x: 40 }}
            animate={{ x: 0 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 16 }}
          >
            <motion.g
              initial={false}
              animate={
                act === 'write' || ghost ? { x: 0, y: 0 } : { x: -34, y: BOARD.y - TABLE_Y + 2 }
              }
              transition={still ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 15 }}
            >
              <Shuttle
                key={ghost ? 'helper-3d' : 'helper-flat'}
                job="sweep"
                from={ghost ? HELPER_3D.from : BOARD.x + BOARD.w + 12}
                to={ghost ? HELPER_3D.to : BOARD.x + BOARD.w - 6}
                rest={ghost ? HELPER_3D.rest : BOARD.x + BOARD.w + 8}
                y={ghost ? HELPER_3D.y : TABLE_Y}
                cycle={1.7}
                color={accent === 'mint' ? 'sky' : 'mint'}
                working={ghost ? act !== 'finale' : act === 'write'}
                still={still}
                hopping={!still && act === 'finale'}
                tool={<Broom />}
              />
            </motion.g>
          </motion.g>

          {act === 'finale' && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: BOARD.x - 4, y: BOARD.y + 6 },
                { x: BOARD.x + BOARD.w + 6, y: BOARD.y + 30 },
                { x: BOARD.x + 20, y: BOARD.y - 10 },
              ]}
            />
          ) : null}
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="forms"
          width={W}
          height={H}
          progress={p}
          pip={pip}
          accent={accent}
          thumbs={thumb ? [thumb] : []}
          flatten={flatten}
        />
      </With3DHelpers>
    </div>
  );
}
