import { motion } from 'framer-motion';
import { useEffect, useId, useState } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import {
  BALL_HEIGHTS,
  BOOK,
  FLIP_H as H,
  FLIP_PAGES,
  FLICK,
  FLIP_W as W,
  FLOOR_Y,
  PILE,
  flipAct,
  flipsAt,
  pileLeft,
} from './pilots/flipPlan';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import { Shuttle } from './Shuttle';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';

/** Props for the Make GIF tool's wait scene. */
export interface FlipbookSceneProps {
  /** Overall progress, 0 to 1. A page is flipped as each share passes. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The user's photos, one per page in turn. A bouncing ball when missing. */
  photos?: readonly string[];
  /** How many photos the GIF has, shown on the cover. */
  pages?: number;
  /** Extra classes for the scene's box. */
  className?: string;
}

/** Frames a second while Pip flicks through the finished book. */
const FLICK_MS = FLICK * 1000;

const edge = '#3b3358';
const paper = '#fffdf7';

/** One page's picture: the user's photo, or a ball part-way through its bounce. */
function PagePicture({
  id,
  index,
  photos,
}: {
  id: string;
  index: number;
  photos: readonly string[];
}) {
  const { x, y, w, h } = BOOK;
  const inset = 5;
  const box = { x: x + inset, y: y + inset + 2, w: w - inset * 2, h: h - inset * 2 - 2 };
  const photo = photos.length ? photos[index % photos.length] : undefined;
  if (photo) {
    return (
      <g>
        <clipPath id={`${id}-pic`}>
          <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={1.5} />
        </clipPath>
        <image
          href={photo}
          x={box.x}
          y={box.y}
          width={box.w}
          height={box.h}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${id}-pic)`}
        />
      </g>
    );
  }
  const lift = BALL_HEIGHTS[index % BALL_HEIGHTS.length] ?? 0;
  const ground = box.y + box.h - 6;
  const cy = ground - 5 - lift * (box.h - 18);
  const squash = lift === 0 ? 1.35 : 1;
  return (
    <g data-part="ball-page">
      <path
        d={`M${box.x + 6} ${ground} H${box.x + box.w - 6}`}
        stroke={edge}
        strokeOpacity={0.3}
        strokeWidth={0.8}
      />
      <ellipse
        cx={box.x + 14 + (index % BALL_HEIGHTS.length) * 7}
        cy={cy + (squash > 1 ? 1.4 : 0)}
        rx={5 * squash}
        ry={5 / squash}
        fill="var(--coral)"
        stroke={edge}
        strokeOpacity={0.3}
        strokeWidth={0.5}
      />
    </g>
  );
}

/** The pages underneath, so the book looks thick until they are all flipped. */
function Stack({ left }: { left: number }) {
  return (
    <g data-part="stack">
      {Array.from({ length: Math.max(1, left) }, (_, i) => Math.max(1, left) - i).map((k) => (
        <rect
          key={k}
          x={BOOK.x + k * 0.9}
          y={BOOK.y + 2 + k * 1.1}
          width={BOOK.w}
          height={BOOK.h}
          rx={2}
          fill={k % 2 ? '#f1ece0' : '#e8e2d4'}
          stroke={edge}
          strokeOpacity={0.18}
          strokeWidth={0.4}
        />
      ))}
    </g>
  );
}

/** The finished book, flicked through fast so the pictures move. */
function Flick({ id, photos, still }: { id: string; photos: readonly string[]; still: boolean }) {
  const count = photos.length || BALL_HEIGHTS.length;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (still) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % count), FLICK_MS);
    return () => window.clearInterval(t);
  }, [still, count]);
  return (
    <g data-part="flick" data-page={i}>
      <PagePicture id={id} index={i} photos={photos} />
    </g>
  );
}

/**
 * Images to GIF story: Pip makes a flipbook. Intro: a blank spiral-bound
 * book on a little easel, a pile of the user's photos on the floor. Action:
 * the helper carries each photo over, and Pip flips a page up over the spiral
 * as each share of real progress passes, so the user's photos appear page by
 * page (a ball bouncing across the pages when there are no photos). Finale:
 * Pip thumbs through the bound book fast, the pictures move like the GIF will,
 * speed lines whoosh past and Pip cheers. With reduced motion the pages just
 * change and the finale shows the last page. With WebGL, the 3D cast in
 * pilots/flip3d.ts takes over Pip and the props; the helper stays flat.
 */
export function FlipbookScene({
  progress,
  accent = 'sunshine',
  photos = [],
  pages,
  className = '',
}: FlipbookSceneProps) {
  const still = useStillMotion();
  const id = `flip-${useId().replace(/:/g, '')}`;
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const finished = p >= 1;
  const flips = flipsAt(p);
  const act = flipAct(p);
  const { x, y, w, h } = BOOK;
  const helperColor: Accent = accent === 'coral' ? 'sky' : 'coral';
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;
  const pip = accent === 'coral' ? 'violet' : 'coral';

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="flipbook-scene"
      data-flips={flips}
      data-act={act}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <g data-part="flip-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* The easel and the floor. */}
            <path
              d={`M${x + 18} ${y + h} L${x + 14} ${FLOOR_Y} M${x + w - 12} ${y + h} L${x + w - 4} ${FLOOR_Y} M${x + w / 2} ${y + h} V${FLOOR_Y - 4}`}
              stroke="#8a6a52"
              strokeWidth={2.6}
              strokeLinecap="round"
            />
            <rect x={x + 8} y={y + h + 2} width={w - 4} height={4} rx={2} fill="#b9834f" />
            <rect x={160} y={FLOOR_Y} width={136} height={3} rx={1.5} fill="#4b4466" />

            {/* Photos waiting on the floor; the pile shrinks as the helper takes them. */}
            <g data-part="pile">
              {Array.from({ length: pileLeft(flips) }).map((_, i) => (
                <rect
                  key={i}
                  x={PILE.x - 9 + (i % 2) * 1.5}
                  y={PILE.y - i * 2.4}
                  width={18}
                  height={13}
                  rx={1.5}
                  transform={`rotate(${i % 2 ? 6 : -5} ${PILE.x} ${PILE.y})`}
                  fill={['var(--sky)', 'var(--sunshine)', 'var(--mint)'][i]}
                  stroke={edge}
                  strokeOpacity={0.3}
                  strokeWidth={0.5}
                />
              ))}
            </g>

            {/* Flipped pages, folded back over the spiral. */}
            <g data-part="flipped">
              {Array.from({ length: finished ? 0 : flips }, (_, i) => (
                <path
                  key={i}
                  d={`M${x + 2} ${y - 1 - i * 1.3} h${w - 4}`}
                  stroke={i % 2 ? '#e8e2d4' : '#f6f1e6'}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                />
              ))}
            </g>

            <Stack left={finished ? 3 : FLIP_PAGES - flips} />

            {/* The page on top. */}
            <rect
              x={x}
              y={y + 2}
              width={w}
              height={h}
              rx={2}
              fill={paper}
              stroke={edge}
              strokeOpacity={0.3}
              strokeWidth={0.6}
            />
            {finished ? (
              <Flick id={id} photos={photos} still={still} />
            ) : flips > 0 ? (
              <motion.g
                key={`page-${flips}`}
                data-part="page"
                initial={still ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: still ? 0 : 0.18 }}
              >
                <PagePicture id={`${id}-${flips}`} index={flips - 1} photos={photos} />
              </motion.g>
            ) : (
              <text
                x={x + w / 2}
                y={y + h / 2 + 4}
                textAnchor="middle"
                fontSize={7}
                fontWeight={800}
                fill={edge}
                opacity={0.55}
                data-part="cover"
              >
                {pages ? `${pages} frames` : 'flipbook'}
              </text>
            )}

            {/* The page Pip just flipped, swinging up over the spiral. */}
            {flips > 0 && !finished && !still ? (
              <motion.g
                key={`flip-${flips}`}
                data-part="flipping"
                initial={{ scaleY: 1, opacity: 1 }}
                animate={{ scaleY: -0.12, opacity: [1, 1, 0] }}
                transition={{ duration: 0.45, ease: 'easeIn' }}
                style={{ transformBox: 'view-box', transformOrigin: `${x + w / 2}px ${y}px` }}
              >
                <rect
                  x={x}
                  y={y + 2}
                  width={w}
                  height={h}
                  rx={2}
                  fill={paper}
                  stroke={edge}
                  strokeOpacity={0.3}
                  strokeWidth={0.6}
                />
                {flips > 1 ? (
                  <PagePicture id={`${id}-old-${flips}`} index={flips - 2} photos={photos} />
                ) : null}
              </motion.g>
            ) : null}

            {/* The paper spiral along the top. */}
            <g data-part="spiral">
              {Array.from({ length: 9 }, (_, i) => (
                <ellipse
                  key={i}
                  cx={x + 7 + i * ((w - 14) / 8)}
                  cy={y + 1}
                  rx={1.8}
                  ry={3.2}
                  fill="none"
                  stroke={`var(--${accent === 'violet' ? 'sky' : 'violet'})`}
                  strokeWidth={1.1}
                />
              ))}
            </g>

            {/* Speed lines while Pip flicks through the finished book. */}
            {finished && !still ? (
              <g
                data-part="whoosh"
                stroke={`var(--${accent})`}
                strokeWidth={1.4}
                strokeLinecap="round"
              >
                {[0, 1, 2].map((i) => (
                  <motion.path
                    key={i}
                    d={`M${x + w + 6} ${y + 14 + i * 12} h${12 - i * 3}`}
                    initial={{ opacity: 0, x: -4 }}
                    animate={{ opacity: [0, 1, 0], x: [-4, 6, 10] }}
                    transition={{
                      duration: 0.6,
                      delay: i * 0.12,
                      repeat: Infinity,
                      repeatDelay: 0.2,
                    }}
                  />
                ))}
              </g>
            ) : null}
          </g>

          {/* The helper brings each photo from the pile to the book. */}
          <Shuttle
            job="feed"
            from={PILE.x - 8}
            to={x + w + 8}
            rest={x + w + 18}
            y={FLOOR_Y - 20}
            cycle={2.2}
            color={helperColor}
            working={!finished}
            still={still}
            hopping={!still && finished}
            load={
              <rect
                x={-6}
                y={-5}
                width={12}
                height={9}
                rx={1.2}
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
                { x: x + 4, y: y - 10 },
                { x: x + w + 4, y: y - 4 },
                { x: 284, y: 118 },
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
          kind="gif"
          width={W}
          height={H}
          progress={p}
          pip={pip}
          accent={accent}
          thumbs={photos}
          slices={pages}
        />
      </With3DHelpers>
    </div>
  );
}
