import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import {
  FAV,
  FLOOR_Y,
  MUZZLE,
  PIC,
  RAY_H as H,
  RAY_SIZES,
  RAY_W as W,
  SHELF,
  SHELF_SCALE,
  SHELF_Y as shelfY,
  TAB,
  rayAct,
  sideAfter,
  zapsAt,
} from './pilots/rayPlan';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import { Shuttle } from './Shuttle';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';

/** Props for the Favicon maker tool's wait scene. */
export interface RaySceneProps {
  /** Overall progress, 0 to 1. The picture shrinks one size as each share passes. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The user's picture. A little paper star when missing. */
  photo?: string;
  /** Extra classes for the scene's box. */
  className?: string;
}

/* Same coordinate space as Pip (left 160 of 300 units, full height); the numbers live in rayPlan.ts. */
const edge = '#3b3358';

function Picture({ id, side, photo }: { id: string; side: number; photo?: string }) {
  const r = Math.max(1.5, side * 0.18);
  return (
    <g>
      <rect
        x={-side / 2}
        y={-side / 2 + 1.5}
        width={side}
        height={side}
        rx={r}
        fill="#1b1033"
        opacity={0.2}
      />
      <clipPath id={`${id}-clip-${side}`}>
        <rect x={-side / 2} y={-side / 2} width={side} height={side} rx={r} />
      </clipPath>
      <g clipPath={`url(#${id}-clip-${side})`}>
        <rect x={-side / 2} y={-side / 2} width={side} height={side} fill="#f5f3ff" />
        {photo ? (
          <image
            href={photo}
            x={-side / 2}
            y={-side / 2}
            width={side}
            height={side}
            preserveAspectRatio="xMidYMid slice"
          />
        ) : (
          <path
            transform={`scale(${side / 40})`}
            d="M0 -13 L3.8 -4 L13 -4 L5.6 2 L8.4 11.5 L0 6 L-8.4 11.5 L-5.6 2 L-13 -4 L-3.8 -4 Z"
            fill="var(--sky)"
            stroke={edge}
            strokeOpacity={0.35}
            strokeWidth={1.2}
          />
        )}
      </g>
      <rect
        x={-side / 2}
        y={-side / 2}
        width={side}
        height={side}
        rx={r}
        fill="none"
        stroke={edge}
        strokeOpacity={0.3}
        strokeWidth={0.6}
      />
    </g>
  );
}

/**
 * Favicon story: Pip shrinks a picture with a ray. Intro: the user's picture
 * stands big on a little stand, a browser tab waits at the top with an empty
 * icon spot, and Pip holds a paper ray gun. Action: each zap (one per icon
 * size, in step with real progress) shrinks the picture with a squash and a
 * puff of sparks, and the helper carries a copy of every size to the shelf,
 * so a ladder of icons grows from big to tiny. Finale: the tiniest one flies
 * into the browser tab, the tab's title fills in, and Pip cheers. With reduced
 * motion the picture simply changes size. With WebGL, the 3D cast in
 * pilots/ray3d.ts takes over Pip and the props; the helper stays flat.
 */
export function RayScene({ progress, accent = 'sky', photo, className = '' }: RaySceneProps) {
  const still = useStillMotion();
  const id = `ray-${useId().replace(/:/g, '')}`;
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const finished = p >= 1;
  const zaps = zapsAt(p);
  const act = rayAct(p);
  const side = sideAfter(zaps);
  const firing = !finished && zaps > 0;
  const ray = accent === 'mint' ? 'var(--sunshine)' : 'var(--mint)';
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;
  const pip = accent === 'coral' ? 'violet' : 'coral';

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="ray-scene"
      data-zaps={zaps}
      data-act={act}
      data-in-tab={finished}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${id}-beam`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={ray} stopOpacity={0.95} />
              <stop offset="1" stopColor={ray} stopOpacity={0.25} />
            </linearGradient>
          </defs>

          <g data-part="ray-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* A browser tab with an empty spot for the icon. */}
            <g data-part="tab">
              <path
                d={`M${TAB.x - 6} ${TAB.y + TAB.h} q4 0 5 -4 l2 -${TAB.h - 6} q1 -2 4 -2 h${TAB.w - 10} q3 0 4 2 l2 ${TAB.h - 6} q1 4 5 4 Z`}
                fill="#ece8f7"
                stroke={edge}
                strokeOpacity={0.25}
                strokeWidth={0.6}
              />
              <rect x={164} y={TAB.y + TAB.h} width={132} height={3} fill="#ece8f7" />
              <rect
                x={FAV.x - 4}
                y={FAV.y - 4}
                width={8}
                height={8}
                rx={2}
                fill="none"
                stroke={edge}
                strokeOpacity={finished ? 0 : 0.35}
                strokeDasharray="1.5 1.2"
                strokeWidth={0.6}
              />
              <motion.rect
                data-part="tab-title"
                x={FAV.x + 8}
                y={FAV.y - 1.6}
                height={3.2}
                rx={1.6}
                fill={edge}
                opacity={0.45}
                initial={false}
                animate={{ width: finished ? 44 : 18 }}
                transition={{ duration: still ? 0 : 0.4, delay: still ? 0 : 0.6 }}
              />
              <path
                d={`M${TAB.x + TAB.w - 9} ${FAV.y - 2} l4 4 m0 -4 l-4 4`}
                stroke={edge}
                strokeOpacity={0.4}
                strokeWidth={0.8}
                strokeLinecap="round"
              />
            </g>

            {/* Stand, shelf and floor. */}
            <path
              d={`M${PIC.x} ${PIC.y + 30} V${FLOOR_Y - 2} M${PIC.x - 14} ${FLOOR_Y - 1} h28`}
              stroke="#8a6a52"
              strokeWidth={3.2}
              strokeLinecap="round"
            />
            <rect x={PIC.x - 20} y={PIC.y + 30} width={40} height={4} rx={2} fill="#8a6a52" />
            <g data-part="rack">
              <rect
                x={SHELF.x + 13}
                y={SHELF.top - 6}
                width={2}
                height={FLOOR_Y - SHELF.top + 6}
                fill="#8a6a52"
              />
              {shelfY.map((y) => (
                <rect key={y} x={SHELF.x - 13} y={y} width={28} height={2} rx={1} fill="#b9834f" />
              ))}
            </g>
            <rect x={160} y={FLOOR_Y} width={136} height={3} rx={1.5} fill="#4b4466" />

            {/* A copy of every size so far, big to tiny. */}
            <g data-part="shelf">
              {RAY_SIZES.slice(0, finished ? RAY_SIZES.length - 1 : zaps).map((s, i) => {
                const k = s.side * SHELF_SCALE;
                return (
                  <motion.g
                    key={s.label}
                    data-part="copy"
                    initial={still ? false : { opacity: 0, y: -12, scale: 0.6 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={
                      still
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 260, damping: 16, delay: 0.5 }
                    }
                    style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
                  >
                    <g transform={`translate(${SHELF.x} ${(shelfY[i] ?? 0) - k / 2})`}>
                      <Picture id={id} side={k} photo={photo} />
                    </g>
                    <text
                      x={SHELF.x - 16}
                      y={(shelfY[i] ?? 0) - 1}
                      textAnchor="end"
                      fontSize={4.4}
                      fontWeight={700}
                      fill="currentColor"
                      opacity={0.6}
                    >
                      {s.label}
                    </text>
                  </motion.g>
                );
              })}
            </g>

            {/* The picture itself: squashes with each zap, then flies into the tab. */}
            <motion.g
              data-part="picture"
              initial={false}
              animate={
                finished
                  ? { x: FAV.x, y: FAV.y, scale: 0.75 }
                  : { x: PIC.x, y: PIC.y + 30 - side / 2 - 2, scale: 1 }
              }
              transition={
                still
                  ? { duration: 0 }
                  : finished
                    ? { type: 'spring', stiffness: 90, damping: 14 }
                    : { type: 'spring', stiffness: 300, damping: 18 }
              }
            >
              <motion.g
                key={zaps}
                initial={false}
                animate={
                  still || !firing
                    ? { scaleX: 1, scaleY: 1 }
                    : { scaleX: [1.25, 0.85, 1.05, 1], scaleY: [0.8, 1.15, 0.97, 1] }
                }
                transition={{ duration: 0.45, delay: 0.12 }}
              >
                <Picture id={id} side={side} photo={photo} />
              </motion.g>
            </motion.g>

            {/* The beam, one burst per zap. */}
            {firing ? (
              <motion.g
                key={`beam-${zaps}`}
                data-part="beam"
                initial={still ? false : { opacity: 0 }}
                animate={still ? { opacity: 0.8 } : { opacity: [0, 1, 1, 0.35] }}
                transition={{ duration: 0.5, times: [0, 0.15, 0.6, 1] }}
              >
                <path
                  d={`M${MUZZLE.x} ${MUZZLE.y - 1.6} L${PIC.x - side / 2} ${PIC.y + 30 - side / 2 - 2 - side * 0.3} L${PIC.x - side / 2} ${PIC.y + 30 - side / 2 - 2 + side * 0.3} L${MUZZLE.x} ${MUZZLE.y + 1.6} Z`}
                  fill={`url(#${id}-beam)`}
                />
                {[0, 1, 2].map((i) => (
                  <motion.circle
                    key={i}
                    r={1.4}
                    fill={ray}
                    initial={false}
                    animate={
                      still
                        ? { cx: MUZZLE.x + 20 + i * 12, cy: MUZZLE.y - 4 }
                        : {
                            cx: [MUZZLE.x, PIC.x - side / 2],
                            cy: [MUZZLE.y, MUZZLE.y - 6 + i * 6],
                            opacity: [1, 0],
                          }
                    }
                    transition={{ duration: 0.5, delay: i * 0.08, repeat: still ? 0 : 1 }}
                  />
                ))}
              </motion.g>
            ) : null}

            {/* Pip's paper ray gun, with a little kick on every zap. */}
            <motion.g
              key={`gun-${zaps}`}
              data-part="ray-gun"
              initial={false}
              animate={
                still || !firing
                  ? { rotate: finished ? -35 : 0 }
                  : { rotate: [0, -10, 0], x: [0, -2, 0] }
              }
              transition={{ duration: 0.35 }}
              style={{ transformBox: 'view-box', transformOrigin: '146px 100px' }}
            >
              <path
                d="M140 104 l4 -9 h6 l-3 9 Z"
                fill="var(--violet)"
                stroke={edge}
                strokeOpacity={0.35}
                strokeWidth={0.6}
              />
              <path
                d={`M143 89 h14 l${MUZZLE.x - 157} 1.5 v3 l-${MUZZLE.x - 157} 1.5 h-14 Z`}
                fill="#e9e5fb"
                stroke={edge}
                strokeOpacity={0.35}
                strokeWidth={0.6}
              />
              {[147, 150, 153].map((x) => (
                <rect key={x} x={x} y={89} width={1.4} height={6} fill={ray} opacity={0.85} />
              ))}
              <circle cx={MUZZLE.x} cy={MUZZLE.y} r={1.8} fill={ray} />
            </motion.g>
          </g>

          {/* The helper carries a copy of each size from the stand to the shelf. */}
          <Shuttle
            job="carry"
            from={PIC.x + 10}
            to={SHELF.x - 12}
            rest={PIC.x + 22}
            y={FLOOR_Y - 20}
            cycle={1.8}
            color={accent === 'coral' ? 'sunshine' : 'coral'}
            working={!finished}
            still={still}
            hopping={!still && finished}
            load={
              <rect
                x={-4}
                y={-5}
                width={8}
                height={8}
                rx={2}
                fill="var(--sky)"
                stroke={edge}
                strokeOpacity={0.3}
                strokeWidth={0.5}
              />
            }
          />

          {finished && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: FAV.x + 2, y: FAV.y + 12 },
                { x: TAB.x + 60, y: TAB.y + 28 },
                { x: 276, y: 120 },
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
          kind="favicon"
          width={W}
          height={H}
          progress={p}
          pip={pip}
          accent={accent}
          thumbs={photo ? [photo] : []}
        />
      </With3DHelpers>
    </div>
  );
}
