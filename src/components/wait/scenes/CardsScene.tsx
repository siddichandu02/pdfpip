import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Sheet, Shuttle } from './Shuttle';
import { PageFace } from './PageFace';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';

/** Props for the Organize pages tool's wait scene. */
export interface CardsSceneProps {
  /** Overall progress, 0 to 1. A card lands on the neat stack as each share passes. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** How many cards Pip deals in the story. */
  cards?: number;
  /** First pages of the user's files, dealt in turn. Ruled paper when missing. */
  thumbs?: readonly string[];
  /** Extra classes for the scene's box. */
  className?: string;
}

/*
 * Same coordinate space as Pip (left 160 of 300 units, full height). Pip's
 * `hold` paw is at (142, 117); the riffle happens in the air above it.
 */
const W = 300;
const H = 180;
const PAW = { x: 142, y: 117 };
const RIFFLE = { x: 150, y: 70 };
const CARD = { w: 26, h: 34 };
const TABLE_Y = 156;
const STACK_X = 262;
/** Where the messy cards lie before Pip picks them up, with a tilt each. */
const MESS: readonly (readonly [number, number])[] = [
  [204, -16],
  [216, 11],
  [208, 24],
  [222, -7],
  [198, 6],
  [228, 19],
  [212, -24],
  [220, 3],
];
/**
 * With the 3D table the pile is on the left, where a helper would hide it,
 * so the helper tidies strays along the far end of the spread instead.
 */
const HELPER_3D = { from: 236, to: 268, rest: 272, y: 124 };
const SPINES: readonly Accent[] = ['sky', 'coral', 'mint', 'sunshine', 'violet'];

const edge = '#3b3358';

/** A small page card drawn around its own centre, with a coloured spine like the board. */
function Card({
  i,
  accent,
  thumb,
  clip,
}: {
  i: number;
  accent: Accent;
  thumb?: string;
  clip: string;
}) {
  const { w, h } = CARD;
  const x = -w / 2;
  const y = -h / 2;
  return (
    <>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={2.5}
        fill="#fbf9ff"
        stroke={edge}
        strokeWidth={0.8}
      />
      <PageFace
        x={x + 4}
        y={y + 3}
        w={w - 7}
        h={h - 6}
        href={thumb}
        accent={accent}
        clip={`${clip}-${i}`}
      />
      <rect
        x={x + 0.4}
        y={y + 0.4}
        width={2.6}
        height={h - 0.8}
        rx={1.2}
        fill={`var(--${SPINES[i % SPINES.length]})`}
      />
    </>
  );
}

/**
 * Organize story in three acts. Intro: the user's pages lie in a messy spread
 * on the table and a paper helper wanders up to the neat pile. Action: Pip
 * riffles a deck in the air like a card dealer, and with each real step of
 * progress a page leaves the mess, arcs over Pip's paws and lands squarely on
 * the pile, which counts up. Finale: the helper squares the pile, Pip cheers
 * and the pile sparkles. With reduced motion everything stands still.
 */
export function CardsScene({
  progress,
  accent = 'sky',
  cards = 6,
  thumbs = [],
  className = '',
}: CardsSceneProps) {
  const still = useStillMotion();
  const clip = `cards-${useId().replace(/:/g, '')}`;
  const total = Math.max(1, Math.min(cards, MESS.length));
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const landed = Math.min(total, Math.floor(p * total + 1e-9));
  const finished = landed >= total;
  const riffling = !still && !finished;
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const thumb = (i: number) => (thumbs.length ? thumbs[i % thumbs.length] : undefined);
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 170, damping: 18 };
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="cards-scene"
      data-landed={landed}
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
          {/* The 3D layer draws its own table, cards, pile, rake and Pip's paws. */}
          <g data-part="cards-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* Table */}
            <rect x={184} y={TABLE_Y} width={110} height={8} rx={3} fill="#4b4466" />
            <rect x={184} y={TABLE_Y} width={110} height={2.5} rx={1.2} fill="#6c6590" />

            {/* The messy spread: cards not dealt yet, lying flat-ish at odd angles. */}
            {Array.from({ length: total }, (_, i) => i)
              .filter((i) => i >= landed)
              .map((i) => {
                const [x, tilt] = MESS[i] ?? [210, 0];
                const next = i === landed && riffling;
                return (
                  <motion.g
                    key={`mess-${i}`}
                    data-part="card-mess"
                    initial={false}
                    animate={{
                      x,
                      y: TABLE_Y - CARD.h / 2 + 6 - (total - i) * 0.6,
                      rotate: next ? [tilt, tilt + 6, tilt] : tilt,
                    }}
                    transition={
                      next
                        ? { rotate: { duration: 0.6, repeat: Infinity }, default: spring }
                        : spring
                    }
                  >
                    <g transform="scale(1 0.55)">
                      <Card i={i} accent={accent} thumb={thumb(i)} clip={clip} />
                    </g>
                  </motion.g>
                );
              })}

            {/* The neat pile, in the new order. */}
            {Array.from({ length: landed }, (_, i) => (
              <motion.g
                key={`pile-${i}`}
                data-part="card-pile"
                initial={still ? false : { x: RIFFLE.x, y: RIFFLE.y - 24, rotate: -20, scale: 1.1 }}
                animate={{
                  x: STACK_X + (finished ? 0 : i % 2 ? 1 : -1),
                  y: TABLE_Y - CARD.h / 2 - 1 - i * 2.5,
                  rotate: finished ? 0 : i % 2 ? 2 : -2,
                  scale: 1,
                }}
                transition={spring}
              >
                <Card i={i} accent={accent} thumb={thumb(i)} clip={clip} />
              </motion.g>
            ))}

            {/* A tag on the pile that counts the cards in order. */}
            {landed > 0 ? (
              <motion.g
                key={`tag-${landed}`}
                data-part="pile-count"
                initial={still ? false : { scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                style={{
                  originX: `${STACK_X + 14}px`,
                  originY: `${TABLE_Y - 40 - landed * 2.5}px`,
                }}
              >
                <circle
                  cx={STACK_X + 14}
                  cy={TABLE_Y - 40 - landed * 2.5}
                  r={6.5}
                  fill={`var(--${accent})`}
                />
                <text
                  x={STACK_X + 14}
                  y={TABLE_Y - 40 - landed * 2.5 + 2.6}
                  textAnchor="middle"
                  fontSize={7.5}
                  fontWeight={800}
                  fill="#14102a"
                >
                  {landed}
                </text>
              </motion.g>
            ) : null}

            {/* The riffle: two half decks bend toward each other and cards cascade between them. */}
            {finished ? null : (
              <g data-part="riffle" data-riffling={riffling}>
                {[-1, 1].map((side) => (
                  <motion.g
                    key={side}
                    initial={false}
                    animate={
                      riffling
                        ? {
                            x: [RIFFLE.x + side * 17, RIFFLE.x + side * 12, RIFFLE.x + side * 17],
                            rotate: [side * 16, side * 26, side * 16],
                          }
                        : { x: RIFFLE.x + side * 17, rotate: side * 16 }
                    }
                    transition={
                      riffling ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' } : spring
                    }
                    style={{ y: RIFFLE.y }}
                  >
                    {[2, 1, 0].map((k) => (
                      <g key={k} transform={`translate(${side * k * 1.2} ${-k * 1.6})`}>
                        <Card i={k + (side > 0 ? 3 : 0)} accent={accent} clip={clip} />
                      </g>
                    ))}
                  </motion.g>
                ))}
                {riffling
                  ? [0, 1, 2, 3].map((k) => (
                      <motion.g
                        key={k}
                        data-part="riffle-card"
                        initial={{ opacity: 0 }}
                        animate={{
                          x: [RIFFLE.x + (k % 2 ? 14 : -14), RIFFLE.x, RIFFLE.x],
                          y: [RIFFLE.y - 6, RIFFLE.y + 10, RIFFLE.y + 14],
                          rotate: [k % 2 ? 22 : -22, 0, 0],
                          opacity: [0, 1, 0],
                        }}
                        transition={{
                          duration: 0.9,
                          delay: k * 0.22,
                          repeat: Infinity,
                          ease: 'easeIn',
                        }}
                      >
                        <g transform="scale(0.85)">
                          <Card i={k + 1} accent={accent} thumb={thumb(k)} clip={clip} />
                        </g>
                      </motion.g>
                    ))
                  : null}
              </g>
            )}

            {/* Paws under the deck, so the riffle sits in Pip's grip. */}
            {finished ? null : (
              <path
                d={`M${PAW.x - 2} ${PAW.y - 3} Q${PAW.x + 3} ${PAW.y - 20} ${PAW.x + 8} ${RIFFLE.y + 22}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth={4.5}
                strokeLinecap="round"
              />
            )}
          </g>

          {/* The helper carries stray cards over to the pile, then squares it and cheers. */}
          {/* Keyed on the 3D layer, so its looping walk restarts on the new path. */}
          <motion.g
            key={ghost ? 'helper-3d' : 'helper-flat'}
            initial={still ? false : { x: 60 }}
            animate={{ x: 0 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 16 }}
          >
            <Shuttle
              job="carry"
              from={ghost ? HELPER_3D.from : 236}
              to={ghost ? HELPER_3D.to : 284}
              rest={ghost ? HELPER_3D.rest : 288}
              y={ghost ? HELPER_3D.y : TABLE_Y - 20}
              cycle={2.2}
              color={accent === 'mint' ? 'sunshine' : 'mint'}
              working={!finished}
              still={still}
              hopping={!still && finished}
              load={
                <Sheet w={9} h={12} fill={`color-mix(in srgb, var(--${accent}) 22%, #fbf9ff)`} />
              }
            />
          </motion.g>

          {finished && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: STACK_X - 16, y: TABLE_Y - 30 - total * 2.5 },
                { x: STACK_X + 12, y: TABLE_Y - 44 - total * 2.5 },
                { x: STACK_X - 2, y: TABLE_Y - 56 - total * 2.5 },
              ]}
            />
          ) : null}
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="organize"
          width={W}
          height={H}
          progress={progress}
          pip={pip}
          accent={accent}
          thumbs={thumbs}
          slices={total}
        />
      </With3DHelpers>
    </div>
  );
}
