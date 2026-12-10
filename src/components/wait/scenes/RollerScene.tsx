import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Shuttle } from './Shuttle';
import { PageFace } from './PageFace';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';
import type { PaintMark } from './pilots/pilot';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';

/** The user's watermark as the scene paints it (shared with the 3D layer). */
export type SceneMark = PaintMark;

/** Props for the Watermark PDF tool's wait scene. */
export interface RollerSceneProps {
  /** Overall progress, 0 to 1. Each page is painted over its share. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** How many pages Pip paints in the story. */
  pages?: number;
  /** What gets painted on; a plain "DRAFT" when missing. */
  mark?: SceneMark;
  /** The user's first page, shown on every sheet. Ruled paper when missing. */
  thumb?: string;
  /** Extra classes for the scene's box. */
  className?: string;
}

/* Same coordinate space as Pip (left 160 of 300 units, full height). */
const W = 300;
const H = 180;
const FLOOR_Y = 166;
const PAGE = { x: 192, y: 52, w: 64, h: 86 };
const ROLLER_W = 72;
const PILE_X = 272;
const MAX_PAGES = 8;

const edge = '#3b3358';
/** The helper's walk when the 3D layer is on: its own tray sits on a crate further right. */
const HELPER_3D = { from: 296, to: 238, rest: 296, y: 148 };

/** The watermark drawn on a page whose top left is (0, 0). */
function MarkArt({ mark, clip }: { mark: SceneMark; clip: string }) {
  const { w, h } = PAGE;
  const angle = mark.angle ?? 45;
  const spots = mark.tiled
    ? [
        [w * 0.25, h * 0.18],
        [w * 0.75, h * 0.18],
        [w * 0.5, h * 0.4],
        [w * 0.0, h * 0.4],
        [w * 1.0, h * 0.4],
        [w * 0.25, h * 0.62],
        [w * 0.75, h * 0.62],
        [w * 0.5, h * 0.84],
        [w * 0.0, h * 0.84],
        [w * 1.0, h * 0.84],
      ]
    : [[w / 2, h / 2]];
  const size = mark.tiled ? 0.42 : 0.82;
  const text = mark.picture ? '' : mark.text?.trim() || 'DRAFT';
  return (
    <g clipPath={`url(#${clip}-page)`} data-part="roller-mark">
      {spots.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${-angle})`}>
          {mark.picture ? (
            <image
              href={mark.picture}
              x={(-w * size) / 2}
              y={(-w * size) / 4}
              width={w * size}
              height={(w * size) / 2}
              preserveAspectRatio="xMidYMid meet"
            />
          ) : (
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontWeight={800}
              fontSize={Math.min(14, (w * size * 1.6) / Math.max(text.length, 1))}
              fill={mark.color ?? '#d6293a'}
              fillOpacity={0.55}
            >
              {text}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}

/** A paint roller drawn with its drum centred at (0, 0) and its handle running down-left. */
function Roller({ accent }: { accent: Accent }) {
  return (
    <g data-part="roller">
      <path
        d={`M${ROLLER_W / 2 + 3} 0 h4 v12 h-${ROLLER_W / 2 + 18} l-26 30`}
        fill="none"
        stroke="#9b97b4"
        strokeWidth={2.2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <rect
        x={-36}
        y={38}
        width={13}
        height={7}
        rx={3}
        fill="#d79a68"
        stroke={edge}
        strokeWidth={0.8}
        transform="rotate(-48 -30 41)"
      />
      <rect
        x={-ROLLER_W / 2}
        y={-6}
        width={ROLLER_W}
        height={12}
        rx={6}
        fill={`var(--${accent})`}
        stroke={edge}
        strokeWidth={0.8}
      />
      {[-24, -8, 8, 24].map((x) => (
        <path
          key={x}
          d={`M${x} -4.5 v9`}
          stroke="#fff"
          strokeOpacity={0.35}
          strokeWidth={1.4}
          strokeLinecap="round"
        />
      ))}
    </g>
  );
}

/**
 * Watermark story in three acts. Intro: a clean page stands on an easel and
 * a paper helper carries in a tray of paint. Action: Pip rolls the page top
 * to bottom with a big paint roller, and the user's real watermark (their
 * words, colour, angle and layout, or their picture) appears behind it as
 * real progress comes in; each finished page slides onto a small pile and a
 * fresh one goes up. Finale: the roller rests in the tray, Pip cheers and the
 * last page sparkles. With reduced motion the roller rests in the tray and
 * the mark appears without the rolling.
 */
export function RollerScene({
  progress,
  accent = 'sunshine',
  pages = 4,
  mark = {},
  thumb,
  className = '',
}: RollerSceneProps) {
  const still = useStillMotion();
  const clip = `roller-${useId().replace(/:/g, '')}`;
  const total = Math.max(1, Math.min(pages, MAX_PAGES));
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const done = Math.min(total, Math.floor(p * total + 1e-9));
  const finished = done >= total;
  // How far down the current page the paint has got.
  const share = finished ? 1 : p * total - done;
  const line = PAGE.y + PAGE.h * share;
  const rolling = !still && !finished;
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 170, damping: 28 };
  const trayX = 176;
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="roller-scene"
      data-painted={done}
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
          <defs>
            <clipPath id={`${clip}-page`}>
              <rect x={0} y={0} width={PAGE.w} height={PAGE.h} rx={2.5} />
            </clipPath>
            <clipPath id={`${clip}-wet`}>
              {/* Starts dry on every new page. */}
              <motion.rect
                key={finished ? 'last' : `wet-${done}`}
                x={-4}
                y={-4}
                width={PAGE.w + 8}
                initial={still || done === 0 ? false : { height: 0 }}
                animate={{ height: Math.max(0, line - PAGE.y) + 4 }}
                transition={still ? { duration: 0 } : { duration: 0.35, ease: 'easeOut' }}
              />
            </clipPath>
          </defs>

          {/* The 3D layer draws its own easel, pages, tray, roller and drying stand. */}
          <g data-part="roller-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* Easel */}
            <path
              d={`M${PAGE.x + 10} ${PAGE.y + PAGE.h} L${PAGE.x + 2} ${FLOOR_Y} M${PAGE.x + PAGE.w - 10} ${PAGE.y + PAGE.h} L${PAGE.x + PAGE.w - 2} ${FLOOR_Y} M${PAGE.x + PAGE.w / 2} ${PAGE.y - 6} V${FLOOR_Y}`}
              stroke="#8a6a52"
              strokeWidth={3}
              strokeLinecap="round"
            />
            <rect
              x={PAGE.x - 4}
              y={PAGE.y + PAGE.h - 1}
              width={PAGE.w + 8}
              height={5}
              rx={2}
              fill="#a57f60"
            />
            <rect x={166} y={FLOOR_Y} width={130} height={3} rx={1.5} fill="#4b4466" />

            {/* The page on the easel; a fresh one slides up after each finished page. */}
            <motion.g
              key={finished ? 'last' : `page-${done}`}
              initial={still || done === 0 ? false : { y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={spring}
            >
              <g transform={`translate(${PAGE.x} ${PAGE.y})`} data-part="easel-page">
                <rect
                  width={PAGE.w}
                  height={PAGE.h}
                  rx={2.5}
                  fill="#fbf9ff"
                  stroke={edge}
                  strokeWidth={0.8}
                />
                <PageFace
                  x={5}
                  y={8}
                  w={PAGE.w - 10}
                  h={PAGE.h - 16}
                  href={thumb}
                  accent={accent}
                  clip={`${clip}-face`}
                />
                <g clipPath={`url(#${clip}-wet)`}>
                  <MarkArt mark={mark} clip={clip} />
                </g>
              </g>
            </motion.g>

            {/* Little pile of finished pages. */}
            {Array.from({ length: finished ? total - 1 : done }, (_, i) => (
              <motion.g
                key={`done-${i}`}
                data-part="page-done"
                initial={
                  still
                    ? false
                    : { x: PAGE.x + PAGE.w / 2, y: PAGE.y + 30, rotate: -10, scale: 2.6 }
                }
                animate={{ x: PILE_X, y: FLOOR_Y - 14 - i * 2.4, rotate: i % 2 ? 3 : -3, scale: 1 }}
                transition={spring}
              >
                <rect
                  x={-11}
                  y={-14}
                  width={22}
                  height={28}
                  rx={1.6}
                  fill="#fbf9ff"
                  stroke={edge}
                  strokeWidth={0.7}
                />
                <path
                  d="M-7 4 L7 -6"
                  stroke={mark.color ?? `var(--${accent})`}
                  strokeOpacity={0.6}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              </motion.g>
            ))}

            {/* Paint tray on the floor. */}
            <path
              d={`M${trayX - 14} ${FLOOR_Y - 8} h28 l-4 8 h-20 z`}
              fill="#6c6590"
              stroke={edge}
              strokeWidth={0.8}
            />
            <rect
              x={trayX - 12}
              y={FLOOR_Y - 7}
              width={24}
              height={3}
              rx={1.2}
              fill={`var(--${accent})`}
            />

            {/* The roller: rides the wet edge down the page, rolling up and down. */}
            <g data-part="roller-arm" data-rolling={rolling}>
              <motion.g
                initial={false}
                animate={
                  finished || still
                    ? { x: trayX + 8, y: FLOOR_Y - 12, rotate: -12 }
                    : { x: PAGE.x + PAGE.w / 2, y: Math.max(PAGE.y + 4, line), rotate: 0 }
                }
                transition={spring}
              >
                <motion.g
                  animate={rolling ? { y: [-7, 5, -7], x: [0, 1.5, 0] } : { y: 0, x: 0 }}
                  transition={
                    rolling
                      ? { duration: 0.8, ease: 'easeInOut', repeat: Infinity }
                      : { duration: 0.2 }
                  }
                >
                  <Roller accent={accent} />
                </motion.g>
              </motion.g>
              {rolling ? (
                <motion.circle
                  data-part="drip"
                  r={1.6}
                  fill={`var(--${accent})`}
                  initial={{ cx: PAGE.x + 12, cy: line, opacity: 1 }}
                  animate={{ cy: [line, line + 14], opacity: [1, 0] }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: 'easeIn' }}
                />
              ) : null}
            </g>
          </g>

          {/* The helper keeps topping up the paint tray, then cheers at the end. */}
          <motion.g
            key={ghost ? 'helper-3d' : 'helper-flat'}
            initial={still ? false : { x: 60 }}
            animate={{ x: 0 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 16 }}
          >
            <Shuttle
              job="refill"
              from={ghost ? HELPER_3D.from : 292}
              to={ghost ? HELPER_3D.to : trayX + 24}
              rest={ghost ? HELPER_3D.rest : 294}
              y={ghost ? HELPER_3D.y : FLOOR_Y - 20}
              cycle={3.2}
              color={accent === 'mint' ? 'sky' : 'mint'}
              working={!finished}
              still={still}
              hopping={!still && finished}
              load={
                <g>
                  <path d="M-5 -4 h10 l-1 9 h-8 z" fill="#c9c4da" stroke={edge} strokeWidth={0.6} />
                  <path d="M-5 -4 h10 v2.5 h-10 z" fill={`var(--${accent})`} />
                </g>
              }
            />
          </motion.g>

          {finished && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: PAGE.x - 6, y: PAGE.y + 6 },
                { x: PAGE.x + PAGE.w + 6, y: PAGE.y + 18 },
                { x: PAGE.x + PAGE.w / 2, y: PAGE.y - 12 },
              ]}
            />
          ) : null}
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="watermark"
          width={W}
          height={H}
          progress={progress}
          pip={pip}
          accent={accent}
          thumbs={thumb ? [thumb] : []}
          slices={total}
          mark={mark}
        />
      </With3DHelpers>
    </div>
  );
}
