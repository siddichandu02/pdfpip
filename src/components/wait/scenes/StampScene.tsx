import { motion } from 'framer-motion';
import { useId } from 'react';
import type { NumberPosition } from '../../../lib/pdf/number-format';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Sheet as BlankSheet, Shuttle } from './Shuttle';
import { PageFace } from './PageFace';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';

/** Props for the Page numbers tool's wait scene. */
export interface StampSceneProps {
  /** Overall progress, 0 to 1. A page gets its number as each share passes. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** How many pages Pip stamps in the story. */
  pages?: number;
  /** What the stamps say, in order. Plain numbers when missing. */
  labels?: readonly (string | null)[];
  /** Where on each page the number lands. */
  position?: NumberPosition;
  /** The user's first page, shown on every sheet. Ruled paper when missing. */
  thumb?: string;
  /** Extra classes for the scene's box. */
  className?: string;
}

/* Same coordinate space as Pip (left 160 of 300 units, full height). */
const W = 300;
const H = 180;
const TABLE_Y = 156;
const PAGE = { w: 30, h: 40 };
const PAD = { x: 182, y: TABLE_Y - 3 };
const SPOT_X = 218;
const PILE_X = 270;
const MAX_PAGES = 8;
/**
 * With the 3D desk the finished pages go to a tray on the right, where the
 * flat helper's path would hide them, so it fetches fresh sheets along the
 * desk's front edge instead.
 */
const HELPER_3D = { from: 298, to: 284, rest: 298, y: 128 };

const edge = '#3b3358';

/** Where the number sits on a page drawn around its own centre. */
function markSpot(position: NumberPosition) {
  const [row, col] = position.split('-');
  const x = col === 'left' ? -PAGE.w / 2 + 6 : col === 'right' ? PAGE.w / 2 - 6 : 0;
  const y = row === 'top' ? -PAGE.h / 2 + 5 : PAGE.h / 2 - 4;
  return { x, y, anchor: col === 'left' ? 'start' : col === 'right' ? 'end' : 'middle' } as const;
}

function Sheet({
  thumb,
  accent,
  clip,
  label,
  position,
  pop,
}: {
  thumb?: string;
  accent: Accent;
  clip: string;
  label?: string | null;
  position: NumberPosition;
  pop: boolean;
}) {
  const { w, h } = PAGE;
  const spot = markSpot(position);
  return (
    <>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={2.5}
        fill="#fbf9ff"
        stroke={edge}
        strokeWidth={0.8}
      />
      <PageFace
        x={-w / 2 + 3.5}
        y={-h / 2 + 7}
        w={w - 7}
        h={h - 15}
        href={thumb}
        accent={accent}
        clip={clip}
      />
      {label ? (
        <motion.text
          data-part="stamp-mark"
          x={spot.x}
          y={spot.y}
          textAnchor={spot.anchor}
          fontSize={label.length > 6 ? 3.6 : 5}
          fontWeight={800}
          fill={`var(--${accent})`}
          initial={pop ? { scale: 1.8, opacity: 0 } : false}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 600, damping: 16 }}
          style={{ originX: `${spot.x}px`, originY: `${spot.y}px` }}
        >
          {label}
        </motion.text>
      ) : null}
    </>
  );
}

/** A wooden rubber stamp drawn with its rubber face at (0, 0). */
function Stamp({ accent }: { accent: Accent }) {
  return (
    <g data-part="stamp">
      <ellipse cx={0} cy={-34} rx={7} ry={6} fill="#c98a5b" stroke={edge} strokeWidth={0.8} />
      <rect x={-2.6} y={-30} width={5.2} height={16} rx={2} fill="#b0774c" />
      <rect
        x={-11}
        y={-15}
        width={22}
        height={9}
        rx={2.5}
        fill="#d79a68"
        stroke={edge}
        strokeWidth={0.8}
      />
      <rect x={-10} y={-6} width={20} height={6} rx={1.5} fill={`var(--${accent})`} />
    </g>
  );
}

/**
 * Page numbers story in three acts. Intro: a pile of blank pages waits on the
 * desk next to an ink pad, and a paper helper strolls up to the finished pile.
 * Action: Pip inks a rubber stamp and thumps it on the top page; with each real
 * step of progress that page gets its number (in the style and corner the user
 * picked) and slides onto the finished pile, which the helper pats. Finale:
 * the stamp rests on the pad, Pip cheers and the pile sparkles. With reduced
 * motion the stamp stays put and pages appear without travelling.
 */
export function StampScene({
  progress,
  accent = 'coral',
  pages = 5,
  labels,
  position = 'bottom-center',
  thumb,
  className = '',
}: StampSceneProps) {
  const still = useStillMotion();
  const clip = `stamp-${useId().replace(/:/g, '')}`;
  const total = Math.max(1, Math.min(pages, MAX_PAGES));
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const done = Math.min(total, Math.floor(p * total + 1e-9));
  const finished = done >= total;
  const stamping = !still && !finished;
  const label = (i: number) => (labels ? (labels[i] ?? null) : String(i + 1));
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 180, damping: 19 };
  const pageY = (i: number) => TABLE_Y - PAGE.h / 2 + 14 - i * 1.6;
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="stamp-scene"
      data-stamped={done}
      data-act={finished ? 'finale' : 'action'}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <Pip
          pose={finished ? 'celebrate' : 'hold'}
          accent={pip}
          className={`absolute top-0 left-0 h-full transition-opacity duration-300 ${ghost ? 'opacity-0' : ''}`}
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
          overflow="visible"
        >
          {/* The 3D layer draws its own desk, pad, pages, tray and stamp. */}
          <g data-part="stamp-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* Desk */}
            <rect x={166} y={TABLE_Y} width={130} height={8} rx={3} fill="#4b4466" />
            <rect x={166} y={TABLE_Y} width={130} height={2.5} rx={1.2} fill="#6c6590" />

            {/* Ink pad */}
            <rect x={PAD.x - 12} y={PAD.y - 4} width={24} height={7} rx={2} fill="#2a2440" />
            <rect
              x={PAD.x - 10}
              y={PAD.y - 3}
              width={20}
              height={3.5}
              rx={1.2}
              fill={`var(--${accent})`}
              opacity={0.8}
            />

            {/* Blank pages waiting, lying back on the desk; the top one is next. */}
            {Array.from({ length: total }, (_, i) => i)
              .filter((i) => i >= done)
              .reverse()
              .map((i) => (
                <motion.g
                  key={`wait-${i}`}
                  data-part="page-waiting"
                  initial={false}
                  animate={{ x: SPOT_X + (i % 2 ? 0.8 : -0.8), y: pageY(total - 1 - i) }}
                  transition={spring}
                >
                  <g transform="scale(1 0.55)">
                    <Sheet
                      thumb={thumb}
                      accent={accent}
                      clip={`${clip}-w${i}`}
                      position={position}
                      pop={false}
                    />
                  </g>
                </motion.g>
              ))}

            {/* Finished pile: each page carries its number. */}
            {Array.from({ length: done }, (_, i) => (
              <motion.g
                key={`done-${i}`}
                data-part="page-done"
                initial={still ? false : { x: SPOT_X, y: pageY(0) - 8, rotate: -8 }}
                animate={{
                  x: PILE_X + (finished ? 0 : i % 2 ? 1.2 : -1.2),
                  y: TABLE_Y - PAGE.h / 2 - 1 - i * 2.2,
                  rotate: finished ? 0 : i % 2 ? 2 : -2,
                }}
                transition={spring}
              >
                <Sheet
                  thumb={thumb}
                  accent={accent}
                  clip={`${clip}-d${i}`}
                  label={label(i)}
                  position={position}
                  pop={!still && i === done - 1}
                />
              </motion.g>
            ))}

            {/* The stamp: ink, lift, thump on the top page, lift, and again. */}
            <g data-part="stamper" data-stamping={stamping}>
              <motion.g
                initial={false}
                animate={
                  stamping
                    ? {
                        x: [PAD.x, PAD.x, SPOT_X, SPOT_X, SPOT_X, PAD.x],
                        y: [
                          PAD.y - 4,
                          PAD.y - 22,
                          pageY(0) - 34,
                          pageY(0) - 8,
                          pageY(0) - 26,
                          PAD.y - 22,
                        ],
                        rotate: [0, -6, 4, 0, 0, -6],
                      }
                    : finished
                      ? { x: PAD.x, y: PAD.y - 4, rotate: 0 }
                      : { x: SPOT_X, y: pageY(0) - 26, rotate: 0 }
                }
                transition={
                  stamping
                    ? {
                        duration: 1.4,
                        times: [0, 0.18, 0.5, 0.62, 0.78, 1],
                        ease: ['easeOut', 'easeInOut', 'easeIn', 'easeOut', 'easeInOut'],
                        repeat: Infinity,
                      }
                    : spring
                }
              >
                <Stamp accent={accent} />
              </motion.g>
              {stamping ? (
                <motion.g
                  data-part="thump"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0, 1, 0], scale: [0.6, 0.6, 1.2, 1.4] }}
                  transition={{ duration: 1.4, times: [0, 0.6, 0.64, 0.78], repeat: Infinity }}
                  style={{ originX: `${SPOT_X}px`, originY: `${pageY(0) - 4}px` }}
                >
                  {[-1, 1].map((s) => (
                    <path
                      key={s}
                      d={`M${SPOT_X + s * 18} ${pageY(0) - 10} l${s * 6} -4 M${SPOT_X + s * 19} ${pageY(0) - 4} l${s * 7} 0`}
                      stroke={`var(--${accent})`}
                      strokeWidth={1.6}
                      strokeLinecap="round"
                    />
                  ))}
                </motion.g>
              ) : null}
            </g>
          </g>

          {/* The helper brings the next page over to the stamping spot, then cheers. */}
          {/* Keyed on the 3D layer, so its looping walk restarts on the new path. */}
          <motion.g
            key={ghost ? 'helper-3d' : 'helper-flat'}
            initial={still ? false : { x: 50 }}
            animate={{ x: 0 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 16 }}
          >
            <Shuttle
              job="feed"
              from={ghost ? HELPER_3D.from : 294}
              to={ghost ? HELPER_3D.to : SPOT_X + 26}
              rest={ghost ? HELPER_3D.rest : 294}
              y={ghost ? HELPER_3D.y : TABLE_Y - 20}
              cycle={2.6}
              color={accent === 'mint' ? 'sunshine' : 'mint'}
              working={!finished}
              still={still}
              hopping={!still && finished}
              load={<BlankSheet w={10} h={13} />}
            />
          </motion.g>

          {finished && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: PILE_X - 18, y: TABLE_Y - 34 - total * 2.2 },
                { x: PILE_X + 12, y: TABLE_Y - 48 - total * 2.2 },
                { x: PILE_X - 2, y: TABLE_Y - 60 - total * 2.2 },
              ]}
            />
          ) : null}
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="numbers"
          width={W}
          height={H}
          progress={progress}
          pip={pip}
          accent={accent}
          thumbs={thumb ? [thumb] : []}
          slices={total}
          labels={labels}
          position={position}
        />
      </With3DHelpers>
    </div>
  );
}
