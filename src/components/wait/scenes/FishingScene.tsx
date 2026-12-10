import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Shuttle } from './Shuttle';
import { PageFace } from './PageFace';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';
import {
  FISH_H as H,
  FISH_W as W,
  FLOOR_Y,
  SHOW_IN_BUCKET,
  catchCount,
  caughtAt,
} from './pilots/fishingPlan';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';

/** Props for the Extract images tool's wait scene. */
export interface FishingSceneProps {
  /** Overall progress, 0 to 1. A picture is caught as each share passes. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** How many pictures are being fished out. 5 when missing. */
  count?: number;
  /** Small previews of the real pictures, used in turn for each catch. */
  pictures?: readonly string[];
  /** The PDF's first page, shown as the pond's surface. */
  thumb?: string;
  /** Extra classes for the scene's box. */
  className?: string;
}

/* Same coordinate space as Pip (left 160 of 300 units, full height); size and floor come from fishingPlan. */
/** The page lies flat like a pond: drawn upright at POND, then squashed and leaned back. */
const POND = { x: 216, y: 120, w: 80, h: 72, skew: -16, squash: 0.5 };
const HOOK = { x: 251, y: 138 };
const GRIP = { x: 140, y: 119 };
const TIP = { x: 214, y: 30 };
/** Where a catch hangs under the rod tip before it swings to the bucket. */
const DANGLE = { x: 214, y: 58 };
const BUCKET = { x: 164, y: FLOOR_Y - 22, w: 28, h: 22 };
const CARD = { w: 16, h: 13 };
const CATCH_S = 1.6;
/** The helper's walk when the 3D layer is on: it nets at the pond's right edge, clear of the 3D rod. */
const HELPER_3D = { from: 284, to: 272, rest: 278, y: 136 };

const edge = '#3b3358';

/** One caught picture: a little white-bordered card with the real image on it. */
function Card({ href, accent, clip }: { href?: string; accent: Accent; clip: string }) {
  const { w, h } = CARD;
  return (
    <>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={1}
        fill="#ffffff"
        stroke={edge}
        strokeWidth={0.6}
      />
      <PageFace
        x={-w / 2 + 1.2}
        y={-h / 2 + 1.2}
        w={w - 2.4}
        h={h - 2.4}
        href={href}
        accent={accent}
        clip={clip}
      />
    </>
  );
}

/** A tin bucket with an accent band and a wire handle, top-left at (0, 0). */
function BucketBack() {
  const { w } = BUCKET;
  return (
    <>
      <path
        d={`M1 0 Q${w / 2} -16 ${w - 1} 0`}
        stroke="#6c6590"
        strokeWidth={1}
        fill="none"
        data-part="bucket-handle"
      />
      <ellipse cx={w / 2} cy={0} rx={w / 2} ry={3} fill="#3a3352" />
    </>
  );
}

function BucketFront({ accent, count }: { accent: Accent; count: number }) {
  const { w, h } = BUCKET;
  return (
    <>
      <path
        d={`M0 0 L${w} 0 L${w - 3} ${h} L3 ${h} Z`}
        fill="#d9d4ef"
        stroke={edge}
        strokeWidth={0.9}
        strokeLinejoin="round"
      />
      <path d={`M0.8 5 L${w - 0.8} 5 L${w - 1.4} 9 L1.4 9 Z`} fill={`var(--${accent})`} />
      <ellipse cx={w / 2} cy={0} rx={w / 2} ry={3} fill="none" stroke={edge} strokeWidth={0.9} />
      {count > 0 ? (
        <text
          data-part="bucket-count"
          x={w / 2}
          y={h - 3.5}
          textAnchor="middle"
          fontSize={5}
          fontWeight={800}
          fill={edge}
        >
          {count}
        </text>
      ) : null}
    </>
  );
}

/**
 * Extract images story in three acts. Intro: the PDF page lies flat like a
 * little pond, Pip sits on the bank with a fishing rod and the paper helper
 * minds a bucket. Action: for each real picture saved the float bobs, the line
 * goes tight and a card with that very picture is reeled out of the page,
 * dangles under the rod tip and swings into the bucket, which counts up.
 * Finale: the rod rests against the bucket, Pip cheers and the bucket
 * sparkles. With reduced motion there are no ripples and catches simply
 * appear in the bucket.
 */
export function FishingScene({
  progress,
  accent = 'mint',
  count,
  pictures,
  thumb,
  className = '',
}: FishingSceneProps) {
  const still = useStillMotion();
  const clip = `fish-${useId().replace(/:/g, '')}`;
  const total = catchCount(count);
  const caught = caughtAt(progress, total);
  const finished = caught >= total;
  const fishing = !still && !finished;
  const reeling = fishing && caught > 0;
  const pictureFor = (i: number) =>
    pictures && pictures.length > 0 ? pictures[i % pictures.length] : undefined;
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 120, damping: 15 };
  const times = [0, 0.15, 0.55, 0.75, 1];
  // The newest catch is still flying while the bucket shows the ones before it.
  const flying = !still && caught > 0 ? caught - 1 : -1;
  const inBucket = Array.from({ length: caught }, (_, i) => i)
    .filter((i) => i !== flying || finished)
    .slice(-SHOW_IN_BUCKET);
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;
  const pondT = `translate(${POND.x} ${POND.y}) skewX(${POND.skew}) scale(1 ${POND.squash})`;

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="fishing-scene"
      data-caught={caught}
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
          {/* The 3D layer draws its own pond, bucket, rod and catches. */}
          <g data-part="fishing-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* Bank */}
            <rect x={164} y={FLOOR_Y} width={134} height={6} rx={3} fill="#4b4466" />

            {/* The page as a pond */}
            <g transform={pondT} data-part="pond">
              <rect
                x={-2}
                y={-2}
                width={POND.w + 4}
                height={POND.h + 4}
                rx={3}
                fill="#e9e4fb"
                stroke={edge}
                strokeWidth={1.4}
              />
              <PageFace
                x={4}
                y={4}
                w={POND.w - 8}
                h={POND.h - 8}
                href={thumb}
                accent={accent}
                clip={`${clip}-pond`}
              />
              <rect
                x={0}
                y={0}
                width={POND.w}
                height={POND.h}
                rx={2}
                fill="var(--sky)"
                opacity={0.22}
              />
              {/* Little waves drifting across the page */}
              {[16, 34, 52].map((y, i) => (
                <motion.path
                  key={y}
                  d={`M6 ${y} q7 -4 14 0 t14 0 t14 0 t14 0 t14 0`}
                  stroke="#ffffff"
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  fill="none"
                  opacity={0.7}
                  initial={false}
                  animate={fishing ? { x: [0, 6, 0] } : { x: 0 }}
                  transition={
                    fishing
                      ? { duration: 3 + i * 0.6, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0 }
                  }
                />
              ))}
            </g>

            {/* Ripples round the hook while Pip waits for a bite */}
            {fishing ? (
              <g data-part="ripples">
                {[0, 0.8].map((delay) => (
                  <motion.ellipse
                    key={delay}
                    cx={HOOK.x}
                    cy={HOOK.y + 1}
                    rx={3}
                    ry={1.2}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={0.8}
                    initial={{ scale: 0.4, opacity: 0.9 }}
                    animate={{ scale: 3.2, opacity: 0 }}
                    transition={{ duration: 1.6, repeat: Infinity, delay, ease: 'easeOut' }}
                  />
                ))}
              </g>
            ) : null}

            {/* Bucket back, then the pictures inside it, then its front */}
            <g transform={`translate(${BUCKET.x} ${BUCKET.y})`}>
              <BucketBack />
              {inBucket.map((i, n) => (
                <motion.g
                  key={`kept-${i}`}
                  data-part="kept"
                  initial={false}
                  animate={{
                    x: BUCKET.w / 2 + (n - (inBucket.length - 1) / 2) * 4,
                    y: -2 - (n % 2) * 1.5,
                    rotate: n % 2 ? 12 : -10,
                  }}
                  transition={spring}
                >
                  <Card href={pictureFor(i)} accent={accent} clip={`${clip}-k${i}`} />
                </motion.g>
              ))}
              <BucketFront accent={accent} count={caught} />
            </g>

            {/* Rod and line: in Pip's paw while fishing, leaning on the bucket at the end */}
            {finished ? (
              <g data-part="rod-resting">
                {/* Laid down on the bank, line wound up */}
                <line
                  x1={BUCKET.x + BUCKET.w + 22}
                  y1={FLOOR_Y - 1.4}
                  x2={292}
                  y2={FLOOR_Y - 2.6}
                  stroke="#b0774c"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
                <circle
                  cx={BUCKET.x + BUCKET.w + 30}
                  cy={FLOOR_Y - 3.4}
                  r={3}
                  fill="#efeaff"
                  stroke={edge}
                  strokeWidth={0.7}
                />
              </g>
            ) : (
              <g data-part="rod">
                <motion.line
                  x1={TIP.x}
                  y1={TIP.y}
                  stroke={edge}
                  strokeWidth={0.6}
                  initial={false}
                  animate={
                    reeling
                      ? {
                          x2: [HOOK.x, HOOK.x, DANGLE.x, DANGLE.x, HOOK.x],
                          y2: [HOOK.y, HOOK.y + 3, DANGLE.y - 6, DANGLE.y - 6, HOOK.y],
                        }
                      : { x2: HOOK.x, y2: HOOK.y }
                  }
                  transition={reeling ? { duration: CATCH_S, times } : { duration: 0 }}
                  key={`line-${caught}`}
                />
                <motion.line
                  x1={GRIP.x}
                  y1={GRIP.y}
                  x2={TIP.x}
                  y2={TIP.y}
                  stroke="#b0774c"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  style={{ originX: 0, originY: 1 }}
                  initial={false}
                  animate={reeling ? { rotate: [0, 0, -6, -3, 0] } : { rotate: 0 }}
                  transition={reeling ? { duration: CATCH_S, times } : { duration: 0 }}
                  key={`rod-${caught}`}
                />
                {/* Reel on the handle */}
                <circle
                  cx={GRIP.x + 10}
                  cy={GRIP.y - 6}
                  r={3}
                  fill="#efeaff"
                  stroke={edge}
                  strokeWidth={0.7}
                />
                {/* Float that bobs while waiting */}
                <motion.g
                  data-part="float"
                  initial={false}
                  animate={fishing ? { y: [0, 1.4, 0] } : { y: 0 }}
                  transition={fishing ? { duration: 1.1, repeat: Infinity } : { duration: 0 }}
                >
                  <circle
                    cx={HOOK.x}
                    cy={HOOK.y - 1}
                    r={2}
                    fill="#ffffff"
                    stroke={edge}
                    strokeWidth={0.5}
                  />
                  <path d={`M${HOOK.x - 2} ${HOOK.y - 1} a2 2 0 0 1 4 0 Z`} fill={`var(--coral)`} />
                </motion.g>
              </g>
            )}

            {/* The newest catch: out of the page, under the tip, into the bucket */}
            {flying >= 0 && !finished ? (
              <motion.g
                key={`catch-${flying}`}
                data-part="catch"
                initial={{ x: HOOK.x, y: HOOK.y + 3, opacity: 0, scale: 0.5, rotate: 0 }}
                animate={{
                  x: [HOOK.x, HOOK.x, DANGLE.x, BUCKET.x + 6, BUCKET.x + BUCKET.w / 2],
                  y: [HOOK.y + 3, HOOK.y + 2, DANGLE.y, BUCKET.y - 26, BUCKET.y - 2],
                  opacity: [0, 1, 1, 1, 1],
                  scale: [0.5, 0.8, 1, 1, 0.9],
                  rotate: [0, -8, 6, -14, -10],
                }}
                transition={{ duration: CATCH_S, times }}
              >
                <Card href={pictureFor(flying)} accent={accent} clip={`${clip}-c${flying}`} />
              </motion.g>
            ) : null}
          </g>

          {/* The helper dips a little net at the pond's edge, then cheers. */}
          <motion.g
            initial={still ? false : { x: 40 }}
            animate={{ x: 0 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 16 }}
          >
            <Shuttle
              job="net"
              from={ghost ? HELPER_3D.from : 200}
              to={ghost ? HELPER_3D.to : 214}
              rest={ghost ? HELPER_3D.rest : 204}
              y={ghost ? HELPER_3D.y : FLOOR_Y - 20}
              cycle={CATCH_S * 1.25}
              color={accent === 'mint' ? 'sunshine' : 'mint'}
              working={!finished}
              still={still}
              hopping={!still && finished}
              tool={
                <g>
                  <path
                    d="M2 -8 L14 -18"
                    stroke="#8a6a4f"
                    strokeWidth={1.4}
                    strokeLinecap="round"
                  />
                  <ellipse
                    cx={17}
                    cy={-17}
                    rx={5}
                    ry={3}
                    fill="none"
                    stroke={edge}
                    strokeWidth={0.9}
                  />
                  <path
                    d="M12.5 -16 Q17 -9 21.5 -16"
                    fill="#ffffff"
                    fillOpacity={0.35}
                    stroke={edge}
                    strokeWidth={0.5}
                  />
                </g>
              }
            />
          </motion.g>

          {finished && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: BUCKET.x - 4, y: BUCKET.y - 10 },
                { x: BUCKET.x + BUCKET.w / 2, y: BUCKET.y - 20 },
                { x: BUCKET.x + BUCKET.w + 6, y: BUCKET.y - 8 },
              ]}
            />
          ) : null}
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="extract"
          width={W}
          height={H}
          progress={progress}
          pip={pip}
          accent={accent}
          thumbs={[thumb ?? '', ...(pictures ?? [])]}
          slices={total}
        />
      </With3DHelpers>
    </div>
  );
}
