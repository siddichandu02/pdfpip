import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Sheet, Shuttle } from './Shuttle';
import { PageFace } from './PageFace';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import {
  CAMERA_H as H,
  CAMERA_W as W,
  FLOOR_Y,
  LINE,
  MAX_PRINTS,
  hangAt,
} from './pilots/cameraPlan';

/** Props for the PDF to images tool's wait scene. */
export interface CameraSceneProps {
  /** Overall progress, 0 to 1. A print comes out as each share passes. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** Page numbers being photographed, in order. 1 to 5 when missing. */
  pages?: readonly number[];
  /** The user's first page, shown on the stand and on every print. */
  thumb?: string;
  /** Extra classes for the scene's box. */
  className?: string;
}

/* Same coordinate space as Pip (left 160 of 300 units, full height); the line and prints come from cameraPlan. */
const STAND = { x: 252, w: 34, h: 46 };
const STAND_Y = FLOOR_Y - 12 - STAND.h;
const CAM = { x: 186, y: 104 };
const PRINT = { w: 11, h: 14 };
const SHOT_S = 1.3;

const edge = '#3b3358';
/** The helper's walk when the 3D layer is on: it keeps clear of the 3D camera. */
const HELPER_3D = { from: 292, to: 274, rest: 286, y: 150 };

/** An instant camera on a tripod, lens facing right, drawn around (0, 0). */
function Camera({ accent, flashing }: { accent: Accent; flashing: boolean }) {
  return (
    <g data-part="camera">
      {/* Tripod */}
      <path
        d={`M0 8 L-11 ${FLOOR_Y - CAM.y} M0 8 L11 ${FLOOR_Y - CAM.y} M0 8 L0 ${FLOOR_Y - CAM.y - 2}`}
        stroke="#6c6590"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <rect
        x={-15}
        y={-10}
        width={28}
        height={19}
        rx={4}
        fill="#efeaff"
        stroke={edge}
        strokeWidth={0.9}
      />
      <rect x={-15} y={1} width={28} height={3} fill={`var(--${accent})`} />
      <rect
        x={-11}
        y={-14}
        width={8}
        height={5}
        rx={1.5}
        fill="#cfc7ef"
        stroke={edge}
        strokeWidth={0.8}
      />
      {/* Flash window */}
      <motion.rect
        data-part="flash-bulb"
        x={4}
        y={-8}
        width={7}
        height={4}
        rx={1}
        fill="#fff6d6"
        stroke={edge}
        strokeWidth={0.6}
        animate={flashing ? { fill: ['#fff6d6', '#fff6d6', '#ffffff', '#fff6d6'] } : undefined}
        transition={{ duration: SHOT_S, times: [0, 0.48, 0.52, 0.7], repeat: Infinity }}
      />
      {/* Lens */}
      <circle cx={13} cy={0} r={6.5} fill="#2a2440" stroke={edge} strokeWidth={0.9} />
      <circle cx={13} cy={0} r={3.6} fill="#4b4466" />
      <circle cx={14.4} cy={-1.4} r={1.1} fill="#ffffff" opacity={0.75} />
      {/* Print slot */}
      <rect x={-12} y={-11} width={18} height={1.6} rx={0.8} fill="#2a2440" />
    </g>
  );
}

function Print({
  thumb,
  accent,
  clip,
  page,
  developing,
}: {
  thumb?: string;
  accent: Accent;
  clip: string;
  page: number;
  developing: boolean;
}) {
  const { w, h } = PRINT;
  return (
    <>
      <rect
        x={-w / 2}
        y={0}
        width={w}
        height={h}
        rx={0.8}
        fill="#ffffff"
        stroke={edge}
        strokeWidth={0.6}
      />
      <PageFace
        x={-w / 2 + 1.2}
        y={1.2}
        w={w - 2.4}
        h={h - 4.4}
        href={thumb}
        accent={accent}
        clip={clip}
      />
      {/* The picture develops from dark to clear. */}
      <motion.rect
        data-part="developer"
        x={-w / 2 + 1.2}
        y={1.2}
        width={w - 2.4}
        height={h - 4.4}
        fill="#2a2440"
        initial={developing ? { opacity: 0.92 } : false}
        animate={{ opacity: 0 }}
        transition={{ duration: 1.6, ease: 'easeOut', delay: 0.3 }}
      />
      <text x={0} y={h - 0.9} textAnchor="middle" fontSize={2.4} fontWeight={800} fill={edge}>
        {page}
      </text>
      {/* Clothes peg */}
      <rect
        x={-1.2}
        y={-3.4}
        width={2.4}
        height={5}
        rx={0.8}
        fill={`var(--${accent})`}
        stroke={edge}
        strokeWidth={0.4}
      />
    </>
  );
}

/**
 * PDF to images story in three acts. Intro: a page stands on a little copy
 * stand under a clothesline, Pip waits behind an instant camera on a tripod.
 * Action: with each real page drawn the camera flashes, a print slides out of
 * the top, arcs up and is pegged to the line, where it develops from dark to
 * the real page. Finale: Pip cheers, the helper hops and the line sparkles.
 * With reduced motion there is no flash and prints simply appear on the line.
 */
export function CameraScene({
  progress,
  accent = 'sky',
  pages,
  thumb,
  className = '',
}: CameraSceneProps) {
  const still = useStillMotion();
  const clip = `cam-${useId().replace(/:/g, '')}`;
  const numbers = (pages && pages.length > 0 ? pages : [1, 2, 3, 4, 5]).slice(0, MAX_PRINTS);
  const total = numbers.length;
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const done = Math.min(total, Math.floor(p * total + 1e-9));
  const finished = done >= total;
  const shooting = !still && !finished;
  const onStand = numbers[Math.min(done, total - 1)] ?? 1;
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 120, damping: 15 };
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="camera-scene"
      data-shots={done}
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
          {/* The 3D layer draws its own camera, stand, line and prints. */}
          <g data-part="camera-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* Floor */}
            <rect x={164} y={FLOOR_Y} width={134} height={6} rx={3} fill="#4b4466" />

            {/* Clothesline between two posts */}
            <path
              d={`M${LINE.x1} ${LINE.y1 - 4} V${FLOOR_Y} M${LINE.x2} ${LINE.y2 - 4} V${FLOOR_Y}`}
              stroke="#6c6590"
              strokeWidth={1.6}
            />
            <path
              d={`M${LINE.x1} ${LINE.y1} Q${(LINE.x1 + LINE.x2) / 2} ${(LINE.y1 + LINE.y2) / 2 + 14} ${LINE.x2} ${LINE.y2}`}
              stroke={edge}
              strokeWidth={0.7}
              fill="none"
            />

            {/* Copy stand with the page being photographed */}
            <path
              d={`M${STAND.x - 10} ${FLOOR_Y} L${STAND.x} ${STAND_Y + STAND.h} L${STAND.x + 10} ${FLOOR_Y}`}
              stroke="#b0774c"
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
            />
            <rect
              x={STAND.x - STAND.w / 2 - 3}
              y={STAND_Y + STAND.h - 1}
              width={STAND.w + 6}
              height={3}
              rx={1.2}
              fill="#c98a5b"
            />
            <motion.g
              key={`stand-${onStand}`}
              data-part="stand-page"
              data-page={onStand}
              initial={still ? false : { y: -8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={spring}
            >
              <rect
                x={STAND.x - STAND.w / 2}
                y={STAND_Y}
                width={STAND.w}
                height={STAND.h}
                rx={2}
                fill="#fbf9ff"
                stroke={edge}
                strokeWidth={0.8}
              />
              <PageFace
                x={STAND.x - STAND.w / 2 + 3}
                y={STAND_Y + 4}
                w={STAND.w - 6}
                h={STAND.h - 10}
                href={thumb}
                accent={accent}
                clip={`${clip}-stand`}
              />
              <text
                x={STAND.x}
                y={STAND_Y + STAND.h - 1.6}
                textAnchor="middle"
                fontSize={3.4}
                fontWeight={800}
                fill={`var(--${accent})`}
              >
                p. {onStand}
              </text>
            </motion.g>

            {/* Flash lighting up the page */}
            {shooting ? (
              <motion.g
                data-part="flash"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0, 0.85, 0] }}
                transition={{ duration: SHOT_S, times: [0, 0.48, 0.52, 0.75], repeat: Infinity }}
              >
                <path
                  d={`M${CAM.x + 19} ${CAM.y - 3} L${STAND.x - STAND.w / 2} ${STAND_Y} L${STAND.x - STAND.w / 2} ${STAND_Y + STAND.h} Z`}
                  fill="#fff6d6"
                  opacity={0.55}
                />
                <rect
                  x={STAND.x - STAND.w / 2 - 2}
                  y={STAND_Y - 2}
                  width={STAND.w + 4}
                  height={STAND.h + 4}
                  rx={3}
                  fill="#ffffff"
                  opacity={0.5}
                />
              </motion.g>
            ) : null}

            {/* Camera, with a little recoil at each shot */}
            <motion.g
              initial={false}
              animate={
                shooting
                  ? { x: [CAM.x, CAM.x, CAM.x - 1.5, CAM.x], y: CAM.y }
                  : { x: CAM.x, y: CAM.y }
              }
              transition={
                shooting
                  ? { duration: SHOT_S, times: [0, 0.5, 0.55, 0.8], repeat: Infinity }
                  : spring
              }
            >
              <Camera accent={accent} flashing={shooting} />
            </motion.g>

            {/* Prints pegged to the line */}
            {numbers.slice(0, done).map((page, i) => {
              const spot = hangAt(i, total);
              const fresh = !still && i === done - 1;
              return (
                <motion.g
                  key={`print-${i}`}
                  data-part="print"
                  data-page={page}
                  initial={fresh ? { x: CAM.x - 3, y: CAM.y - 26, rotate: -20, scale: 0.6 } : false}
                  animate={{
                    x: spot.x,
                    y: spot.y,
                    rotate: finished ? 0 : i % 2 ? 4 : -4,
                    scale: 1,
                  }}
                  transition={spring}
                >
                  <Print
                    thumb={thumb}
                    accent={accent}
                    clip={`${clip}-p${i}`}
                    page={page}
                    developing={fresh}
                  />
                </motion.g>
              );
            })}
          </g>

          {/* The helper feeds the next page up to the copy stand, then cheers. */}
          <motion.g
            initial={still ? false : { x: 40 }}
            animate={{ x: 0 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 16 }}
          >
            <Shuttle
              job="feed"
              from={ghost ? HELPER_3D.from : 290}
              to={ghost ? HELPER_3D.to : STAND.x + STAND.w / 2 + 6}
              rest={ghost ? HELPER_3D.rest : 216}
              y={ghost ? HELPER_3D.y : FLOOR_Y - 20}
              cycle={SHOT_S * 2}
              color={accent === 'mint' ? 'sunshine' : 'mint'}
              working={!finished}
              still={still}
              hopping={!still && finished}
              load={<Sheet />}
            />
          </motion.g>

          {finished && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: 214, y: 18 },
                { x: 248, y: 14 },
                { x: 284, y: 20 },
              ]}
            />
          ) : null}
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="pdf-images"
          width={W}
          height={H}
          progress={progress}
          pip={pip}
          accent={accent}
          thumbs={thumb ? [thumb] : []}
          slices={total}
        />
      </With3DHelpers>
    </div>
  );
}
