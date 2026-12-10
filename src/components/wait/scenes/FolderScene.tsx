import { motion } from 'framer-motion';
import { useId } from 'react';
import { useStillMotion } from '../../../useStillMotion';
import { Pip } from '../../pip/Pip';
import type { Accent } from '../../ui/accent';
import { Shuttle } from './Shuttle';
import { PageFace } from './PageFace';
import { Sparkles } from './Sparkles';
import { With3DHelpers } from './With3DHelpers';
import { Pip3DSlot } from './pilots/Pip3DSlot';
import { usePip3D } from './pilots/usePip3D';
import {
  FOLDER_H,
  FOLDER_W,
  PEELED_AT,
  PEEL_END,
  WRITE_END,
  folderAct,
  labelText,
  shownText,
  writtenAt,
} from './pilots/folderPlan';

/** Props for the Edit metadata tool's wait scene. */
export interface FolderSceneProps {
  /** Overall progress, 0 to 1. */
  progress: number;
  /** The tool's accent colour, used for its props and glow. */
  accent?: Accent;
  /** The new title written on the label. Empty means a blank label. */
  title?: string;
  /** Everything removed: the label stays blank and gets a "clean" mark. */
  wiped?: boolean;
  /** The user's first page, peeking out of the folder. */
  thumb?: string;
  /** Extra classes for the scene's box. */
  className?: string;
}

/* Same coordinate space as Pip (left 160 of 300 units, full height). */
const W = FOLDER_W;
const H = FOLDER_H;
const TABLE_Y = 156;
const FOLDER = { x: 196, y: 86, w: 82, h: 70 };
const TAB = { x: FOLDER.x + 8, y: FOLDER.y - 12, w: 44, h: 13 };
const LABEL = { w: 38, h: 9 };
const BIN = { x: 286, y: TABLE_Y };
/** Where the fresh label is held while Pip writes on it. */
const DESK_LABEL = { x: 176, y: 64 };
/** Where the helper works while the 3D desk is up: by the wire bin at the desk's far end. */
const HELPER_3D = { from: 284, to: 266, rest: 286, y: 126 };

const edge = '#3b3358';
const MANILA = '#f2d398';
const MANILA_BACK = '#e4bd76';
const INK = '#2b2440';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Edit details story in three acts, tied to real progress. Peel: the old label
 * on the folder tab lifts at a corner, comes off and is crumpled into the bin.
 * Write: Pip's marker scribbles along a fresh label and the new title appears
 * letter by letter as the work moves on (or a blank label gets a small tick
 * when everything was removed). Stick: the label lands on the tab with a
 * press, the helper pats the folder, sparkles. Reduced motion: no flight, the
 * label just changes.
 */
export function FolderScene({
  progress,
  accent = 'sunshine',
  title = '',
  wiped = false,
  thumb,
  className = '',
}: FolderSceneProps) {
  const still = useStillMotion();
  const clip = `folder-${useId().replace(/:/g, '')}`;
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const act = folderAct(p);
  const peeled = p >= PEELED_AT;
  const written = writtenAt(p);
  const stuck = p >= WRITE_END;
  const text = labelText(title);
  const shown = shownText(text, written);
  const writing = !still && act === 'write';
  const pip = accent === 'coral' ? 'violet' : 'coral';
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 200, damping: 20 };
  const labelX = TAB.x + (TAB.w - LABEL.w) / 2;
  const labelY = TAB.y + 2;
  const pip3d = usePip3D();
  const ghost = pip3d.ghost;

  return (
    <div
      className={`relative h-full ${className}`}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="folder-scene"
      data-act={act}
      data-written={shown}
      data-pip-3d={ghost}
    >
      <With3DHelpers width={W} height={H}>
        <Pip
          pose={act === 'finale' ? 'celebrate' : 'hold'}
          accent={pip}
          className={`absolute top-0 left-0 h-full transition-opacity duration-300 ${ghost ? 'opacity-0' : ''}`}
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
          overflow="visible"
        >
          {/* The 3D layer draws its own desk, folder, labels, marker and bin. */}
          <g data-part="folder-flat" style={ghost ? { display: 'none' } : undefined}>
            {/* Desk and a little bin. */}
            <rect x={166} y={TABLE_Y} width={130} height={8} rx={3} fill="#4b4466" />
            <rect x={166} y={TABLE_Y} width={130} height={2.5} rx={1.2} fill="#6c6590" />
            <path
              d={`M${BIN.x - 9} ${BIN.y - 20} h18 l-2 20 h-14 z`}
              fill="#6c6590"
              stroke={edge}
              strokeWidth={0.8}
            />
            <path
              d={`M${BIN.x - 6} ${BIN.y - 15} v12 M${BIN.x} ${BIN.y - 15} v12 M${BIN.x + 6} ${BIN.y - 15} v12`}
              stroke="#4b4466"
              strokeWidth={0.8}
            />

            {/* Folder: back with tab, a sheet peeking, front. */}
            <rect x={TAB.x} y={TAB.y} width={TAB.w} height={TAB.h + 6} rx={3} fill={MANILA_BACK} />
            <rect
              x={FOLDER.x}
              y={FOLDER.y}
              width={FOLDER.w}
              height={FOLDER.h}
              rx={4}
              fill={MANILA_BACK}
              stroke={edge}
              strokeWidth={0.6}
            />
            <g transform={`translate(${FOLDER.x + 30} ${FOLDER.y - 8}) rotate(4)`}>
              <rect x={0} y={0} width={40} height={30} rx={2} fill="#fffdf7" />
              <PageFace x={3} y={3} w={34} h={24} href={thumb} accent={accent} clip={clip} />
            </g>
            <motion.g
              data-part="folder-front"
              animate={still || act !== 'finale' ? undefined : { y: [0, -3, 0] }}
              transition={{ duration: 0.5 }}
            >
              <path
                d={`M${FOLDER.x} ${FOLDER.y + 10} h${FOLDER.w} v${FOLDER.h - 14} a4 4 0 0 1 -4 4 h${-FOLDER.w + 8} a4 4 0 0 1 -4 -4 z`}
                fill={MANILA}
                stroke={edge}
                strokeWidth={0.6}
              />
              <path
                d={`M${FOLDER.x + 10} ${FOLDER.y + 30} h40 M${FOLDER.x + 10} ${FOLDER.y + 38} h28`}
                stroke="#d4b071"
                strokeWidth={1.4}
                strokeLinecap="round"
              />
            </motion.g>

            {/* The old label: lifts, comes off and drops in the bin. */}
            {!peeled || !still ? (
              <motion.g
                data-part="old-label"
                initial={false}
                animate={
                  peeled
                    ? {
                        x: BIN.x - labelX - LABEL.w / 2,
                        y: BIN.y - 24 - labelY,
                        rotate: 160,
                        scale: 0.35,
                        opacity: 0.9,
                      }
                    : act === 'peel' && !still
                      ? { x: 0, y: [0, -1.5, 0], rotate: [0, -6, 0], scale: 1, opacity: 1 }
                      : { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }
                }
                transition={
                  peeled
                    ? { type: 'spring', stiffness: 90, damping: 14 }
                    : { duration: 0.9, repeat: Infinity }
                }
                style={{ originX: `${labelX}px`, originY: `${labelY}px` }}
              >
                <rect
                  x={labelX}
                  y={labelY}
                  width={LABEL.w}
                  height={LABEL.h}
                  rx={1.5}
                  fill="#fbf2dc"
                  stroke={edge}
                  strokeWidth={0.5}
                />
                <path
                  d={`M${labelX + 4} ${labelY + 4.8} q4 -3 8 0 t8 0 t8 0`}
                  stroke="#9b8f80"
                  strokeWidth={1.1}
                  fill="none"
                  strokeLinecap="round"
                />
              </motion.g>
            ) : null}

            {/* The fresh label: written on near Pip, then stuck on the tab. */}
            {p >= PEEL_END || still ? (
              <motion.g
                data-part="new-label"
                data-stuck={stuck}
                initial={still ? false : { x: DESK_LABEL.x, y: DESK_LABEL.y + 20, opacity: 0 }}
                animate={
                  stuck
                    ? { x: labelX, y: labelY, opacity: 1, scale: [1.08, 1] }
                    : { x: DESK_LABEL.x, y: DESK_LABEL.y, opacity: 1 }
                }
                transition={spring}
              >
                <rect
                  x={0}
                  y={0}
                  width={LABEL.w}
                  height={LABEL.h}
                  rx={1.5}
                  fill="#fffdf7"
                  stroke={edge}
                  strokeWidth={0.6}
                />
                {shown ? (
                  <text
                    data-part="label-text"
                    x={LABEL.w / 2}
                    y={LABEL.h / 2 + 1.9}
                    textAnchor="middle"
                    fontSize={text.length > 12 ? 4 : 5.2}
                    fontWeight={800}
                    fill={INK}
                  >
                    {shown}
                  </text>
                ) : null}
                {wiped && written >= 1 ? (
                  <path
                    data-part="clean-tick"
                    d={`M${LABEL.w / 2 - 4} ${LABEL.h / 2} l3 2.6 l5 -5`}
                    stroke={`var(--${accent === 'sunshine' ? 'mint' : accent})`}
                    strokeWidth={1.6}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}
              </motion.g>
            ) : null}

            {/* Pip's marker: scribbles along the label while writing. */}
            <g data-part="marker" data-writing={writing}>
              <motion.g
                initial={false}
                animate={
                  writing
                    ? {
                        x: [
                          DESK_LABEL.x + 6,
                          DESK_LABEL.x + LABEL.w * 0.5,
                          DESK_LABEL.x + LABEL.w - 4,
                          DESK_LABEL.x + 6,
                        ],
                        y: [DESK_LABEL.y + 2, DESK_LABEL.y - 1, DESK_LABEL.y + 2, DESK_LABEL.y + 2],
                        rotate: [18, 12, 18, 18],
                      }
                    : act === 'peel' && !still
                      ? { x: labelX + LABEL.w - 2, y: labelY - 2, rotate: 30 }
                      : { x: 150, y: 116, rotate: 28 }
                }
                transition={
                  writing ? { duration: 1.1, ease: 'easeInOut', repeat: Infinity } : spring
                }
              >
                <rect
                  x={-1.6}
                  y={-17}
                  width={3.6}
                  height={15}
                  rx={1.4}
                  fill={`var(--${accent})`}
                  stroke={edge}
                  strokeWidth={0.6}
                />
                <path d="M-1.4 -2 L0.2 1.5 L1.8 -2 Z" fill={INK} />
                <rect x={-1.9} y={-20} width={4.2} height={4} rx={1} fill="#2a2440" />
              </motion.g>
            </g>
          </g>

          {/* The helper clears the old label's scraps into the bin, then cheers. */}
          <motion.g
            initial={still ? false : { x: 40 }}
            animate={{ x: 0 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 16 }}
          >
            <Shuttle
              key={ghost ? 'helper-3d' : 'helper-flat'}
              job="clear"
              from={ghost ? HELPER_3D.from : FOLDER.x + FOLDER.w - 22}
              to={ghost ? HELPER_3D.to : BIN.x - 4}
              rest={ghost ? HELPER_3D.rest : FOLDER.x + FOLDER.w - 14}
              y={ghost ? HELPER_3D.y : TABLE_Y - 20}
              cycle={2.2}
              color={accent === 'mint' ? 'sky' : 'mint'}
              working={act !== 'finale'}
              still={still}
              hopping={!still && act === 'finale'}
              load={
                <path
                  d="M-5 -2 l4 -3 l3 2 l4 -1 l-1 5 l-5 1 z"
                  fill={MANILA}
                  stroke={edge}
                  strokeWidth={0.5}
                  strokeLinejoin="round"
                />
              }
            />
          </motion.g>

          {act === 'finale' && !ghost ? (
            <Sparkles
              still={still}
              points={[
                { x: TAB.x + 4, y: TAB.y - 10 },
                { x: TAB.x + TAB.w + 8, y: TAB.y - 4 },
                { x: TAB.x + TAB.w / 2, y: TAB.y - 20 },
              ]}
            />
          ) : null}
        </svg>
        <Pip3DSlot
          pip3d={pip3d}
          kind="details"
          width={W}
          height={H}
          progress={p}
          pip={pip}
          accent={accent}
          thumbs={thumb ? [thumb] : []}
          label={text}
          wiped={wiped}
        />
      </With3DHelpers>
    </div>
  );
}
