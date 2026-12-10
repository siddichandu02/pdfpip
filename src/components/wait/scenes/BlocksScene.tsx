import { motion } from 'framer-motion';
import { useMemo } from 'react';
import { makeGrid, type QrGrid } from '../../../lib/qr/code';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Helper } from './Helper';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import type { BlockCode } from './pilots/pilot';
import {
  BLOCKS_H,
  BLOCKS_W,
  BUILD_END,
  CELL,
  N,
  SCAN_END,
  SIDE,
  TABLE_Y,
  WALL,
  laidAt,
  layOrder,
  pieces,
} from './pilots/blocksPlan';

/** Props for the QR code tool's wait scene. */
export interface BlocksSceneProps {
  /** Overall progress, 0 to 1. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The code being made; a sample one otherwise. */
  grid?: QrGrid;
  ink?: string;
  paper?: string;
  /** The user's logo, pressed into the middle at the end. */
  logo?: string;
  /** Extra classes for the scene's box. */
  className?: string;
}

const W = BLOCKS_W;
const H = BLOCKS_H;
const PAW = { x: 138, y: 112 };

const edge = '#3b3358';
const COLORS: readonly Accent[] = ['mint', 'sky', 'sunshine', 'coral', 'violet'];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** One path per block: the modules of the code that fall inside it. */
function blockPaths(grid: QrGrid): string[] {
  return Array.from({ length: N * N }, (_, k) =>
    pieces(grid.size, grid.dark, Math.floor(k / N), k % N)
      .map(
        (q) =>
          `M${(q.x * CELL).toFixed(2)} ${(q.y * CELL).toFixed(2)}h${(q.w * CELL + 0.05).toFixed(2)}v${(q.h * CELL + 0.05).toFixed(2)}H${(q.x * CELL).toFixed(2)}z`,
      )
      .join(''),
  );
}

/**
 * QR story in three acts, tied to real progress. Build: Pip tosses toy blocks,
 * each with a piece of the real code on its face, and they thump into a wall
 * from the bottom row up while the helper rides the top of it. Scan: a phone
 * rises and its beam sweeps the finished code. Finale: the phone shows a tick
 * and the blocks' colours melt into one clean code. Reduced motion: blocks
 * simply appear.
 */
export function BlocksScene({
  progress,
  accent = 'mint',
  grid,
  ink = '#16142b',
  paper = '#ffffff',
  logo,
  className = '',
}: BlocksSceneProps) {
  const still = useStillMotion();
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const act = p >= 1 ? 'finale' : p >= BUILD_END ? 'scan' : 'build';
  const sample = useMemo(() => grid ?? makeGrid('https://example.com', 'M'), [grid]);
  const paths = useMemo(() => (sample ? blockPaths(sample) : []), [sample]);
  // The 3D layer gets the code as plain text, so it rebuilds only when the code changes.
  const code = useMemo<BlockCode | undefined>(() => {
    if (!sample) return undefined;
    let bits = '';
    for (let r = 0; r < sample.size; r++)
      for (let c = 0; c < sample.size; c++) bits += sample.dark(r, c) ? '1' : '0';
    return { size: sample.size, bits, ink, paper, logo };
  }, [sample, ink, paper, logo]);
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;
  const total = N * N;
  const laid = laidAt(p);
  const doneRows = Math.floor(laid / N);
  const top = WALL.y + SIDE - doneRows * CELL;
  const swept = clamp01((p - BUILD_END) / (SCAN_END - BUILD_END));
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const done = act === 'finale';
  const next = laid < total ? laid : -1;
  const nextRow = N - 1 - Math.floor(next / N);

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="blocks-scene"
      data-act={act}
      data-laid={laid}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <Pip
          pose={done ? 'celebrate' : 'hold'}
          accent={pip}
          className={`absolute top-0 left-0 h-full transition-opacity duration-300 ${ghost ? 'opacity-0' : ''}`}
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
          overflow="visible"
        >
          {/* The 3D layer draws its own table, blocks, basket, phone and beam. */}
          <g data-part="blocks-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* A low play table. */}
            <rect x={166} y={TABLE_Y} width={130} height={8} rx={3} fill="#4b4466" />
            <rect x={166} y={TABLE_Y} width={130} height={2.5} rx={1.2} fill="#6c6590" />

            {/* Faint outline of what is being built. */}
            <rect
              x={WALL.x}
              y={WALL.y}
              width={SIDE}
              height={SIDE}
              rx={3}
              fill="none"
              stroke="var(--line-strong)"
              strokeDasharray="3 4"
            />

            {paths.map((d, k) => {
              const row = Math.floor(k / N);
              const col = k % N;
              const order = layOrder(row, col);
              if (order >= laid) return null;
              const x = WALL.x + col * CELL;
              const y = WALL.y + row * CELL;
              const tone = COLORS[(row * 2 + col) % COLORS.length] ?? 'mint';
              return (
                <motion.g
                  key={k}
                  data-part="block"
                  initial={
                    still
                      ? false
                      : { x: PAW.x, y: PAW.y - 10, rotate: -120, scale: 0.7, opacity: 0 }
                  }
                  animate={{
                    x,
                    y: still ? y : [PAW.y - 10, WALL.y - 26 + row * 3, y],
                    rotate: 0,
                    scale: 1,
                    opacity: 1,
                  }}
                  transition={
                    still
                      ? { duration: 0 }
                      : {
                          duration: 0.5,
                          ease: 'easeOut',
                          y: { duration: 0.5, times: [0, 0.5, 1], ease: ['easeOut', 'easeIn'] },
                          opacity: { duration: 0.08 },
                        }
                  }
                >
                  <rect width={CELL} height={CELL} rx={done ? 0 : 1.6} fill={paper} />
                  <path d={d} fill={ink} />
                  <motion.rect
                    x={0.6}
                    y={0.6}
                    width={CELL - 1.2}
                    height={CELL - 1.2}
                    rx={1.6}
                    fill="none"
                    stroke={`var(--${tone})`}
                    strokeWidth={1.6}
                    initial={false}
                    animate={{ opacity: done ? 0 : 1 }}
                    transition={{ duration: still ? 0 : 0.35 }}
                  />
                </motion.g>
              );
            })}

            {/* The user's logo is the last piece, pressed into the middle. */}
            {logo && laid >= total ? (
              <motion.g
                data-part="logo"
                initial={still ? false : { scale: 2.2, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                style={{ originX: `${WALL.x + SIDE / 2}px`, originY: `${WALL.y + SIDE / 2}px` }}
              >
                <rect
                  x={WALL.x + SIDE / 2 - 11}
                  y={WALL.y + SIDE / 2 - 11}
                  width={22}
                  height={22}
                  fill={paper}
                />
                <image
                  href={logo}
                  x={WALL.x + SIDE / 2 - 10}
                  y={WALL.y + SIDE / 2 - 10}
                  width={20}
                  height={20}
                />
              </motion.g>
            ) : null}

            {/* The block in Pip's paws, waiting for its turn. */}
            {next >= 0 ? (
              <motion.g
                key={Math.floor(laid / 2)}
                data-part="held"
                initial={still ? false : { scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                style={{ originX: `${PAW.x}px`, originY: `${PAW.y}px` }}
              >
                <g transform={`translate(${PAW.x - CELL / 2} ${PAW.y - CELL / 2}) rotate(-8)`}>
                  <rect
                    width={CELL}
                    height={CELL}
                    rx={2}
                    fill={paper}
                    stroke={`var(--${COLORS[(nextRow * 2 + (next % N)) % COLORS.length] ?? 'mint'})`}
                    strokeWidth={2}
                  />
                  <path d="M4 4h5v5H4z M11 10h4v5h-4z M4 12h4v3H4z" fill={ink} />
                </g>
              </motion.g>
            ) : null}

            {/* Scan: the phone's beam goes down the wall. */}
            {act === 'scan' ? (
              <g data-part="beam">
                <rect
                  x={WALL.x - 4}
                  y={WALL.y + swept * (SIDE - 3)}
                  width={SIDE + 8}
                  height={3}
                  rx={1.5}
                  fill={`var(--${accent})`}
                />
                <rect
                  x={WALL.x}
                  y={WALL.y}
                  width={SIDE}
                  height={swept * SIDE}
                  fill={`var(--${accent})`}
                  opacity={0.16}
                />
              </g>
            ) : null}
            {act !== 'build' ? (
              <motion.g
                data-part="phone"
                initial={still ? false : { y: 70, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={
                  still ? { duration: 0 } : { type: 'spring', stiffness: 160, damping: 18 }
                }
              >
                <g transform={`translate(${PAW.x - 12} ${PAW.y - 30}) rotate(8)`}>
                  <rect width={26} height={46} rx={4.5} fill="#221c3d" stroke={edge} />
                  <rect x={2.4} y={4} width={21.2} height={38} rx={2.5} fill="#f5f5ff" />
                  {done ? (
                    <>
                      <circle cx={13} cy={22} r={8.4} fill="var(--mint)" />
                      <motion.path
                        data-part="tick"
                        d="M8.8 22.4l3 3 5.6-6"
                        fill="none"
                        stroke="#0b0b1a"
                        strokeWidth={2.2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={still ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.35, delay: 0.1 }}
                      />
                    </>
                  ) : (
                    <path
                      d="M6 16v-4h4M20 16v-4h-4M6 28v4h4M20 28v4h-4"
                      fill="none"
                      stroke={edge}
                      strokeWidth={1.6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </g>
              </motion.g>
            ) : null}
          </g>

          {/* The helper rides the wall up, tapping each new row level with a mallet. */}
          <motion.g
            data-part="helper-job"
            data-job="tap"
            data-working={!still && act === 'build'}
            initial={false}
            animate={{ y: act === 'build' ? top : WALL.y }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 16 }}
          >
            <Helper
              x={WALL.x + SIDE - 12}
              y={-20}
              color={accent === 'sky' ? 'sunshine' : 'sky'}
              hopping={!still && done}
            />
            {!done ? (
              <motion.g
                data-part="mallet"
                style={{
                  transformBox: 'view-box',
                  originX: `${WALL.x + SIDE - 18}px`,
                  originY: '-6px',
                }}
                animate={!still && act === 'build' ? { rotate: [10, -55, 10] } : { rotate: 0 }}
                transition={
                  !still && act === 'build'
                    ? { duration: 0.5, repeat: Infinity, ease: [0.6, 0, 1, 1] }
                    : { duration: 0 }
                }
              >
                {/* A little paper mallet. */}
                <path
                  d={`M${WALL.x + SIDE - 18} -6 L${WALL.x + SIDE - 30} -2`}
                  stroke="#8a6a4f"
                  strokeWidth={1.4}
                  strokeLinecap="round"
                />
                <rect
                  x={WALL.x + SIDE - 35}
                  y={-6}
                  width={6}
                  height={8}
                  rx={1.5}
                  fill="#c98f4a"
                  stroke={edge}
                  strokeWidth={0.5}
                />
              </motion.g>
            ) : null}
          </motion.g>

          {done && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: WALL.x - 8, y: WALL.y - 4 },
                { x: WALL.x + SIDE / 2 - 6, y: WALL.y - 14 },
                { x: WALL.x + SIDE + 8, y: WALL.y + 18 },
              ]}
            />
          ) : null}
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="qr"
          width={W}
          height={H}
          progress={progress}
          pip={pip}
          accent={accent}
          code={code}
        />
      </With3DHelpers>
    </div>
  );
}
