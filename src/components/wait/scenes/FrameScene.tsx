import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Shuttle } from './Shuttle';
import { Sparkles } from './Sparkles';
import {
  BAR,
  FRAME_H as H,
  FRAME_W as W,
  FLOOR_Y,
  HUNG_Y,
  NAIL,
  OUT,
  PAW,
  PIC,
  PILE_X,
  SIDES,
  frameAct,
  matAt,
  sidesAt,
} from './pilots/framePlan';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import { With3DHelpers } from './With3DHelpers';

/** Props for the Screenshot beautifier tool's wait scene. */
export interface FrameSceneProps {
  /** Overall progress, 0 to 1. A side of the frame goes on as each share passes. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The user's screenshot. A little app window when missing. */
  photo?: string;
  /** Extra classes for the scene's box. */
  className?: string;
}

const WOOD = '#b9834f';
const WOOD_LIGHT = '#dcaa72';
const edge = '#3b3358';

/** A tiny app window, for when there is no real screenshot. */
function AppWindow({ w, h }: { w: number; h: number }) {
  return (
    <g>
      <rect width={w} height={h} fill="#f5f3ff" />
      <rect width={w} height={6} fill="#e3def8" />
      {['#ff6b8b', '#ffc857', '#3ddc97'].map((c, i) => (
        <circle key={c} cx={3.5 + i * 3.4} cy={3} r={1.1} fill={c} />
      ))}
      <rect x={4} y={10} width={w * 0.5} height={3} rx={1.5} fill="#7c5cff" />
      <rect x={4} y={16} width={w * 0.7} height={2} rx={1} fill="#c7c0e6" />
      <rect x={4} y={20} width={w * 0.6} height={2} rx={1} fill="#c7c0e6" />
      <rect x={w * 0.62} y={10} width={w * 0.3} height={h - 14} rx={2} fill="#ffd1dc" />
    </g>
  );
}

/**
 * Screenshot beautifier story: Pip frames a picture. Intro: the screenshot
 * leans on an easel, bare, with a pile of frame sticks beside it. Action: the
 * coloured background fades in behind it while the helper carries stick after
 * stick from the pile, and each one flies onto its side of the frame as Pip
 * taps it home with a little hammer. Finale: the framed picture rises onto the
 * nail on the wall, swings, and a gallery light comes on. With reduced motion
 * the sides simply appear. Where WebGL is on, a 3D Pip takes over and nails
 * each side on while a turntable brings it round (see pilots/frame3d.ts); the
 * flat easel steps aside and the helper keeps carrying sticks.
 */
export function FrameScene({
  progress,
  accent = 'violet',
  photo,
  className = '',
}: FrameSceneProps) {
  const still = useStillMotion();
  const id = `frame-${useId().replace(/:/g, '')}`;
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const finished = p >= 1;
  const sides = sidesAt(p);
  const mat = matAt(p);
  const act = frameAct(p);
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 140, damping: 16 };

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="frame-scene"
      data-sides={sides}
      data-act={act}
      data-hung={finished}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`${id}-mesh`} cx="20%" cy="15%" r="110%">
              <stop offset="0" stopColor="var(--violet)" />
              <stop offset="0.55" stopColor="var(--coral)" />
              <stop offset="1" stopColor="var(--sunshine)" />
            </radialGradient>
            <linearGradient id={`${id}-light`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff6c9" stopOpacity={0.55} />
              <stop offset="1" stopColor="#fff6c9" stopOpacity={0} />
            </linearGradient>
            <clipPath id={`${id}-pic`}>
              <rect width={PIC.w} height={PIC.h} rx={1.5} />
            </clipPath>
          </defs>

          <g data-part="frame-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* The wall's picture rail and nail. */}
            <rect x={164} y={12} width={132} height={2.4} rx={1.2} fill="#4b4466" opacity={0.6} />
            <circle cx={NAIL.x} cy={NAIL.y} r={2} fill={edge} />
            <circle cx={NAIL.x - 0.6} cy={NAIL.y - 0.6} r={0.7} fill="#fff" opacity={0.6} />

            {/* A gallery light that comes on for the finale. */}
            <motion.path
              data-part="spotlight"
              d={`M${NAIL.x - 6} 14 L${NAIL.x + 6} 14 L${NAIL.x + 50} ${HUNG_Y + 52} L${NAIL.x - 50} ${HUNG_Y + 52} Z`}
              fill={`url(#${id}-light)`}
              initial={false}
              animate={{ opacity: finished ? 1 : 0 }}
              transition={{ duration: still ? 0 : 0.5, delay: still ? 0 : 0.35 }}
            />

            {/* Easel and floor. */}
            <path
              d={`M${PIC.x - 22} 80 L${PIC.x - 32} ${FLOOR_Y} M${PIC.x + 22} 80 L${PIC.x + 32} ${FLOOR_Y} M${PIC.x} 74 L${PIC.x} ${FLOOR_Y - 6}`}
              stroke="#8a6a52"
              strokeWidth={4}
              strokeLinecap="round"
            />
            <rect
              x={PIC.x - 34}
              y={PIC.y + OUT.h / 2 - 1}
              width={68}
              height={4}
              rx={2}
              fill="#8a6a52"
            />
            <rect x={160} y={FLOOR_Y} width={136} height={3} rx={1.5} fill="#4b4466" />

            {/* The pile of sticks still to go on. */}
            <g data-part="pile">
              {Array.from({ length: 4 - sides }, (_, i) => (
                <rect
                  key={i}
                  x={PILE_X - 14}
                  y={FLOOR_Y - 4 - i * 3.6}
                  width={26}
                  height={3.6}
                  rx={1}
                  fill={i % 2 ? WOOD_LIGHT : WOOD}
                  stroke={edge}
                  strokeOpacity={0.25}
                  strokeWidth={0.5}
                  transform={`rotate(${i % 2 ? -4 : 3} ${PILE_X} ${FLOOR_Y - i * 3.6})`}
                />
              ))}
            </g>

            {/* The picture: background, screenshot, then the frame's sides. */}
            <motion.g
              data-part="picture"
              initial={false}
              animate={{ x: PIC.x, y: finished ? HUNG_Y : PIC.y }}
              transition={still ? { duration: 0 } : { type: 'spring', stiffness: 70, damping: 14 }}
            >
              {finished ? (
                <path
                  d={`M${-OUT.w / 2 + 8} ${-OUT.h / 2 + 2} L0 ${NAIL.y - HUNG_Y} L${OUT.w / 2 - 8} ${-OUT.h / 2 + 2}`}
                  fill="none"
                  stroke={edge}
                  strokeWidth={0.8}
                />
              ) : null}
              <motion.g
                initial={false}
                animate={{ rotate: finished && !still ? [0, 4, -3, 1.5, 0] : 0 }}
                transition={{ duration: 1.4, delay: 0.5 }}
                style={{ transformBox: 'view-box', transformOrigin: `0px ${NAIL.y - HUNG_Y}px` }}
              >
                <rect
                  x={-OUT.w / 2 + BAR}
                  y={-OUT.h / 2 + BAR}
                  width={OUT.w - BAR * 2}
                  height={OUT.h - BAR * 2}
                  fill="#ece8f7"
                />
                <motion.rect
                  data-part="mat"
                  x={-OUT.w / 2 + BAR}
                  y={-OUT.h / 2 + BAR}
                  width={OUT.w - BAR * 2}
                  height={OUT.h - BAR * 2}
                  fill={`url(#${id}-mesh)`}
                  initial={false}
                  animate={{ opacity: mat }}
                  transition={{ duration: still ? 0 : 0.3 }}
                />
                <g transform={`translate(${-PIC.w / 2} ${-PIC.h / 2})`}>
                  <rect
                    y={1.5 * mat}
                    width={PIC.w}
                    height={PIC.h}
                    rx={1.5}
                    fill="#1b1033"
                    opacity={0.25 * mat}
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
                      <AppWindow w={PIC.w} h={PIC.h} />
                    )}
                  </g>
                </g>
                {SIDES.slice(0, sides).map((s, i) => (
                  <motion.rect
                    key={s.id}
                    data-part="frame-side"
                    x={s.x}
                    y={s.y}
                    width={s.w}
                    height={s.h}
                    rx={1}
                    fill={i % 2 ? WOOD_LIGHT : WOOD}
                    stroke={edge}
                    strokeOpacity={0.3}
                    strokeWidth={0.6}
                    initial={
                      still ? false : { x: PILE_X - PIC.x - s.x, y: 50, rotate: 30, opacity: 0 }
                    }
                    animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                    transition={spring}
                  />
                ))}
              </motion.g>
            </motion.g>

            {/* Pip taps each new side home with a little hammer. */}
            {!finished ? (
              <motion.g
                key={sides}
                data-part="hammer"
                initial={false}
                animate={still || sides === 0 ? { rotate: -20 } : { rotate: [-20, -55, 10, -20] }}
                transition={{ duration: 0.45 }}
                style={{ transformBox: 'view-box', transformOrigin: `${PAW.x}px ${PAW.y + 4}px` }}
              >
                <path
                  d={`M${PAW.x} ${PAW.y + 4} L${PAW.x + 14} ${PAW.y - 10}`}
                  stroke="#8a6a52"
                  strokeWidth={2.6}
                  strokeLinecap="round"
                />
                <rect
                  x={PAW.x + 10}
                  y={PAW.y - 17}
                  width={10}
                  height={6}
                  rx={1.2}
                  fill="#6c6590"
                  transform={`rotate(45 ${PAW.x + 15} ${PAW.y - 14})`}
                />
              </motion.g>
            ) : null}
          </g>

          {/* The helper carries stick after stick from the pile to the easel. */}
          <Shuttle
            job="carry"
            from={PILE_X - 4}
            to={PIC.x + 36}
            rest={PILE_X - 20}
            y={FLOOR_Y - 20}
            cycle={1.9}
            color={accent === 'mint' ? 'sunshine' : 'mint'}
            working={!finished}
            still={still}
            hopping={!still && finished}
            load={
              <rect
                x={-11}
                y={-2}
                width={22}
                height={3.6}
                rx={1}
                fill={WOOD}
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
                { x: 186, y: 34 },
                { x: 276, y: 40 },
                { x: 272, y: 104 },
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
          kind="shot"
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
