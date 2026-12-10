import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Shuttle } from './Shuttle';
import { With3DHelpers } from './With3DHelpers';
import { Sparkles } from './Sparkles';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import {
  BOOK,
  BOOK_H,
  BOOK_W,
  DESK_Y,
  PERCH,
  PHOTO,
  RIBBON_X,
  SLOTS,
  SPINE,
} from './pilots/scrapbookPlan';

/** Props for the Images to PDF tool's wait scene. */
export interface ScrapbookSceneProps {
  /** Overall progress, 0 to 1. A photo gets pinned in as each share passes. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The user's own photos. Drawn little scenes stand in when empty. */
  photos?: readonly string[];
  /** Extra classes for the scene's box. */
  className?: string;
}

/*
 * Same coordinate space as Pip (left 160 of 300 units, full height). Pip's
 * `hold` paw is at (142, 117); the photo waiting to go in sits just above it.
 * The book's numbers live in scrapbookPlan.ts, shared with the 3D layer.
 */
const W = BOOK_W;
const H = BOOK_H;
const PAW = { x: 142, y: 117 };
const HELD = { x: 146, y: 96 };

/** Little sky, hill and sun scenes so each print looks like a different photo. */
const SHOTS = [
  { sky: 'var(--sky)', hill: 'var(--mint)', sun: 'var(--sunshine)' },
  { sky: 'var(--coral)', hill: 'var(--violet)', sun: 'var(--sunshine)' },
  { sky: 'var(--sunshine)', hill: 'var(--coral)', sun: '#fbf9ff' },
  { sky: 'var(--violet)', hill: 'var(--sky)', sun: 'var(--sunshine)' },
] as const;

const INK = '#1b1633';

/** A white-bordered print drawn around its own centre, with a pin on top. */
function Photo({ i, pinned, href }: { i: number; pinned: boolean; href?: string }) {
  const clip = useId().replace(/:/g, '');
  const { w, h } = PHOTO;
  const shot = SHOTS[i % SHOTS.length] ?? SHOTS[0];
  const x = -w / 2;
  const y = -h / 2;
  const iw = w - 4;
  const ih = h - 9;
  return (
    <>
      <rect x={x + 0.8} y={y + 1.2} width={w} height={h} rx={1.5} fill={INK} opacity={0.18} />
      <rect x={x} y={y} width={w} height={h} rx={1.5} fill="#fbf9ff" />
      {href ? (
        <>
          <clipPath id={clip}>
            <rect x={x + 2} y={y + 2} width={iw} height={ih} />
          </clipPath>
          <image
            href={href}
            x={x + 2}
            y={y + 2}
            width={iw}
            height={ih}
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clip})`}
          />
        </>
      ) : (
        <>
          <rect x={x + 2} y={y + 2} width={iw} height={ih} fill={shot.sky} opacity={0.85} />
          <circle cx={x + iw - 2} cy={y + 6} r={2.4} fill={shot.sun} />
          <path
            d={`M${x + 2} ${y + 2 + ih} L${x + 2} ${y + 2 + ih * 0.6} Q${x + 8} ${y + ih * 0.3} ${x + 13} ${y + 2 + ih * 0.65} T${x + 2 + iw} ${y + ih * 0.55} V${y + 2 + ih} Z`}
            fill={shot.hill}
          />
        </>
      )}
      {pinned ? (
        <g data-part="pin">
          <circle cx={0} cy={y + 1} r={2.6} fill="var(--coral)" stroke={INK} strokeWidth={0.6} />
          <circle cx={-0.8} cy={y + 0.2} r={0.8} fill="#fbf9ff" opacity={0.8} />
        </g>
      ) : null}
    </>
  );
}

/**
 * Images to PDF story in three acts. Intro: a paper helper scoots in and
 * perches on the corner of the open scrapbook. Action: Pip pins the user's
 * photos in one by one as real progress moves, and the helper hops each time
 * one lands. Finale: the book claps shut, a ribbon ties it up with a bow,
 * sparkles pop and Pip cheers. Only the waiting photo's bob loops. With
 * reduced motion everything stands still. Where WebGL is on, a 3D Pip, book
 * and photos take over (scrapbook3d.ts) and only the helper stays flat.
 */
export function ScrapbookScene({
  progress,
  accent = 'mint',
  photos = [],
  className = '',
}: ScrapbookSceneProps) {
  const still = useStillMotion();
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;
  const hide = ghost ? { display: 'none' } : undefined;
  const photo = (i: number) => (photos.length ? photos[i % photos.length] : undefined);
  const total = SLOTS.length;
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const pinned = Math.min(total, Math.floor(p * total + 1e-9));
  const closed = pinned >= total;
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 170, damping: 16 };
  const cover = `color-mix(in srgb, var(--${accent}) 78%, #1b1033)`;
  const coverLight = `color-mix(in srgb, var(--${accent}) 70%, white)`;
  const leaf = `color-mix(in srgb, var(--${accent}) 10%, #fbf9ff)`;
  const fold = { originX: `${SPINE}px`, transformBox: 'view-box' as const };

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="scrapbook-scene"
      data-pinned={pinned}
      data-closed={closed}
      data-act={closed ? 'finale' : 'pinning'}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <Pip
          pose={closed ? 'celebrate' : 'hold'}
          accent={pip}
          className={`absolute top-0 left-0 h-full transition-opacity duration-300 ${ghost ? 'opacity-0' : ''}`}
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
          overflow="visible"
        >
          {/* The book, photos, ribbon and sparkles; the 3D layer draws its own while it plays. */}
          <g data-part="book-flat" style={hide}>
            {/* Desk */}
            <rect x={168} y={DESK_Y} width={128} height={7} rx={3} fill="#4b4466" />
            <rect x={168} y={DESK_Y} width={128} height={2.4} rx={1.2} fill="#6c6590" />

            {/* Back cover peeking out under the right page. */}
            <rect
              x={SPINE}
              y={BOOK.top - 2}
              width={BOOK.page + 3}
              height={BOOK.h + 5}
              rx={3}
              fill={cover}
            />

            {/* Left page, with its half of the cover, folds over onto the right when done. */}
            <motion.g
              data-part="left-page"
              style={fold}
              initial={false}
              animate={{ scaleX: closed ? 0 : 1 }}
              transition={still ? { duration: 0 } : { duration: 0.32, ease: 'easeIn' }}
            >
              <rect
                x={SPINE - BOOK.page - 3}
                y={BOOK.top - 2}
                width={BOOK.page + 3}
                height={BOOK.h + 5}
                rx={3}
                fill={cover}
              />
              <rect
                x={SPINE - BOOK.page}
                y={BOOK.top}
                width={BOOK.page}
                height={BOOK.h}
                rx={2}
                fill={leaf}
              />
              <rect
                x={SPINE - 5}
                y={BOOK.top}
                width={5}
                height={BOOK.h}
                fill={INK}
                opacity={0.08}
              />
            </motion.g>
            <rect x={SPINE} y={BOOK.top} width={BOOK.page} height={BOOK.h} rx={2} fill={leaf} />
            <rect x={SPINE} y={BOOK.top} width={5} height={BOOK.h} fill={INK} opacity={0.08} />

            {/* Photos already pinned. They fly from Pip's paw to their slot. */}
            {SLOTS.slice(0, pinned).map((slot, i) => (
              <motion.g
                key={i}
                data-part="photo-pinned"
                initial={still ? false : { x: HELD.x, y: HELD.y, rotate: -14, scale: 1.1 }}
                animate={{
                  x: slot.x,
                  y: slot.y,
                  rotate: slot.r,
                  scale: 1,
                  opacity: closed ? 0 : 1,
                }}
                transition={
                  closed && !still ? { opacity: { duration: 0.15 }, default: spring } : spring
                }
              >
                <Photo i={i} pinned href={photo(i)} />
              </motion.g>
            ))}

            {/* Front cover swings over from the spine and shuts the book. */}
            {closed ? (
              <motion.g
                data-part="cover"
                style={fold}
                initial={still ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={
                  still
                    ? { duration: 0 }
                    : { delay: 0.3, type: 'spring', stiffness: 260, damping: 18 }
                }
              >
                <rect
                  x={SPINE}
                  y={BOOK.top - 2}
                  width={BOOK.page + 3}
                  height={BOOK.h + 5}
                  rx={3}
                  fill={cover}
                />
                <rect
                  x={SPINE}
                  y={BOOK.top - 2}
                  width={4}
                  height={BOOK.h + 5}
                  fill={INK}
                  opacity={0.25}
                />
                <rect
                  x={SPINE + 14}
                  y={BOOK.top + 12}
                  width={32}
                  height={22}
                  rx={2}
                  fill={coverLight}
                />
                <path
                  d={`M${SPINE + 30} ${BOOK.top + 28} c-6 -4 -7 -9 -3 -10 c2 -0.6 3 1 3 2 c0 -1 1 -2.6 3 -2 c4 1 3 6 -3 10z`}
                  fill="var(--coral)"
                />
              </motion.g>
            ) : null}

            {/* Finale: a ribbon ties the shut book and a bow pops on. */}
            {closed ? (
              <g data-part="ribbon">
                <motion.rect
                  x={RIBBON_X - 2}
                  y={BOOK.top - 2}
                  width={4}
                  height={BOOK.h + 5}
                  fill="var(--coral)"
                  style={{ originY: '0px' }}
                  initial={still ? false : { scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={still ? { duration: 0 } : { delay: 0.55, duration: 0.25 }}
                />
                <g transform={`translate(${RIBBON_X} ${BOOK.top + 9})`}>
                  <motion.g
                    data-part="bow"
                    initial={still ? false : { scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={
                      still
                        ? { duration: 0 }
                        : { delay: 0.8, type: 'spring', stiffness: 360, damping: 12 }
                    }
                  >
                    <path d="M0 0 C-4 -6 -10 -4 -8 0 C-10 4 -4 6 0 0Z" fill="var(--coral)" />
                    <path d="M0 0 C4 -6 10 -4 8 0 C10 4 4 6 0 0Z" fill="var(--coral)" />
                    <path d="M0 0 L-4 8 M0 0 L4 8" stroke="var(--coral)" strokeWidth={2} />
                    <circle r={2} fill={`color-mix(in srgb, var(--coral) 70%, ${INK})`} />
                  </motion.g>
                </g>
              </g>
            ) : null}
          </g>

          {/* The helper scoots in and walks the page's top edge with the glue pot, then hops. */}
          <motion.g
            data-part="helper-wrap"
            initial={still ? false : { x: 70, opacity: 0 }}
            animate={{ x: closed ? -32 : 0, opacity: 1 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 80, damping: 14 }}
          >
            <Shuttle
              job="glue"
              from={PERCH.x}
              to={SPINE + 12}
              rest={PERCH.x}
              y={PERCH.y}
              cycle={2.6}
              color={accent === 'sunshine' ? 'sky' : 'sunshine'}
              working={!closed}
              still={still}
              hopping={!still && closed}
              load={
                <g>
                  <rect
                    x={-4}
                    y={-3}
                    width={8}
                    height={7}
                    rx={1.5}
                    fill="#fbf9ff"
                    stroke={INK}
                    strokeWidth={0.6}
                  />
                  <path d="M-1 -3 v-3 h2 v3" fill="#e9d36b" stroke={INK} strokeWidth={0.5} />
                </g>
              }
            />
          </motion.g>

          <g style={hide}>
            {closed ? (
              <Sparkles
                still={still}
                delay={0.9}
                points={[
                  { x: SPINE - 8, y: BOOK.top + 6 },
                  { x: SPINE + BOOK.page - 6, y: BOOK.top - 12, s: 0.8 },
                  { x: SPINE + 8, y: BOOK.top + BOOK.h - 6, s: 0.6 },
                ]}
              />
            ) : null}

            {/* The next photo, held up and bobbing until it is its turn. */}
            {!closed ? (
              <motion.g
                key={`held-${pinned}`}
                data-part="photo-held"
                data-bobbing={!still}
                initial={still ? false : { x: PAW.x, y: PAW.y, scale: 0.3, rotate: 0 }}
                animate={
                  still
                    ? { x: HELD.x, y: HELD.y, scale: 1, rotate: -14 }
                    : {
                        x: HELD.x,
                        y: [HELD.y, HELD.y - 4, HELD.y],
                        scale: 1,
                        rotate: [-14, -8, -14],
                      }
                }
                transition={
                  still
                    ? { duration: 0 }
                    : {
                        x: spring,
                        scale: spring,
                        y: { duration: 1.2, ease: 'easeInOut', repeat: Infinity },
                        rotate: { duration: 1.2, ease: 'easeInOut', repeat: Infinity },
                      }
                }
              >
                <Photo i={pinned} pinned={false} href={photo(pinned)} />
              </motion.g>
            ) : null}
          </g>
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="images"
          width={W}
          height={H}
          progress={progress}
          pip={pip}
          accent={accent}
          thumbs={photos}
        />
      </With3DHelpers>
    </div>
  );
}
