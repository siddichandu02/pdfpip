import { motion } from 'framer-motion';
import { useState } from 'react';
import type { PhotoMark } from '../../lib/image/photo-mark';
import { useI18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import type { QueuedFile } from '../drop/useFileQueue';
import type { Accent } from '../ui/accent';
import type { CanvasArt } from './markArt';
import { MarkedPhoto } from './MarkedPhoto';
import { usePhotoCanvas } from './usePhotoCanvas';

/** Frames shown before "Show all", so a big batch does not draw everything at once. */
const FIRST = 12;

/** A hand-drawn loop, like a photographer's grease pencil. */
const LOOP =
  'M52 5 C22 3 4 18 4 38 C4 60 24 74 52 73 C80 72 97 58 96 37 C95 16 74 2 40 8 C30 10 22 14 17 20';

/**
 * Every photo in the batch on a strip of film, each with its mark painted on.
 * Click a frame to circle it and see it big.
 */
export function ProofSheet({
  items,
  picked,
  mark,
  art,
  accent,
  onPick,
}: {
  items: readonly QueuedFile[];
  picked: string;
  mark: PhotoMark;
  art: CanvasArt | null;
  accent: Accent;
  onPick: (id: string) => void;
}) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, FIRST);
  return (
    <div className="min-w-0 lg:mt-5">
      <div
        className="rounded-md bg-[#17131f] px-2 py-5"
        style={{
          // Sprocket holes along both edges of the film.
          backgroundImage:
            'repeating-linear-gradient(90deg, transparent 0 7px, #4a4358 7px 15px, transparent 15px 22px), repeating-linear-gradient(90deg, transparent 0 7px, #4a4358 7px 15px, transparent 15px 22px)',
          backgroundSize: '100% 7px, 100% 7px',
          backgroundPosition: '0 6px, 0 calc(100% - 6px)',
          backgroundRepeat: 'no-repeat',
        }}
      >
        <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4" aria-label={t('imageMark.sheet')}>
          {shown.map((item, i) => (
            <Frame
              key={item.id}
              file={item.file}
              number={i + 1}
              on={item.id === picked}
              mark={mark}
              art={art}
              accent={accent}
              onPick={() => onPick(item.id)}
            />
          ))}
        </ul>
      </div>
      {items.length > FIRST && !all ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-2 rounded-full px-3 py-1.5 text-sm font-semibold text-muted underline decoration-dotted underline-offset-4 hover:text-fg"
        >
          {t('imageMark.showAll', { count: items.length })}
        </button>
      ) : null}
    </div>
  );
}

function Frame({
  file,
  number,
  on,
  mark,
  art,
  accent,
  onPick,
}: {
  file: File;
  number: number;
  on: boolean;
  mark: PhotoMark;
  art: CanvasArt | null;
  accent: Accent;
  onPick: () => void;
}) {
  const { t } = useI18n();
  const still = useStillMotion();
  const { canvas, failed } = usePhotoCanvas(file, 260);
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-pressed={on}
        aria-label={t('imageMark.show', { name: file.name })}
        title={file.name}
        onClick={onPick}
        className="group relative block aspect-[4/3] w-full rounded-[3px] bg-black outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
      >
        {canvas ? (
          <MarkedPhoto
            photo={canvas}
            mark={mark}
            art={art}
            className="absolute inset-0 size-full rounded-[3px] object-contain transition-[filter] group-hover:brightness-110"
          />
        ) : failed ? (
          <span className="absolute inset-0 grid place-items-center px-1 text-center text-xs text-[#d6cfe8]">
            Can't open
          </span>
        ) : (
          <span className="absolute inset-0 animate-pulse rounded-[3px] bg-white/10" />
        )}
        <span
          aria-hidden="true"
          className="absolute -bottom-[3px] left-1 rounded-sm bg-[#17131f] px-1 text-[10px] leading-3 font-semibold text-[#f3c878] tabular-nums"
        >
          {number}
        </span>
        {on ? (
          <svg
            viewBox="0 0 100 78"
            preserveAspectRatio="none"
            className="pointer-events-none absolute -inset-1.5 h-[calc(100%+0.75rem)] w-[calc(100%+0.75rem)]"
            aria-hidden="true"
          >
            <motion.path
              d={LOOP}
              fill="none"
              stroke={`var(--${accent})`}
              strokeWidth="3"
              strokeLinecap="round"
              initial={still ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </svg>
        ) : null}
      </button>
    </li>
  );
}
