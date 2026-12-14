import { motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n';
import { isUnsure, wordsOf, type OcrLine, type OcrPage } from '../../lib/ocr/text';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from '../ui/accent';

/** The whole sweep over the photo takes about this long, however many lines there are. */
const SWEEP_S = 1.6;
const pct = (v: number) => `${(v * 100).toFixed(3)}%`;

function lineBox(line: OcrLine) {
  const x = Math.min(...line.map((w) => w.x));
  const y = Math.min(...line.map((w) => w.y));
  const right = Math.max(...line.map((w) => w.x + w.w));
  const bottom = Math.max(...line.map((w) => w.y + w.h));
  return { x, y, w: right - x, h: bottom - y };
}

/**
 * The photo as it was read. A highlighter sweeps over each line once, doubtful
 * words are marked, and clicking any word finds it in the text.
 */
export function PhotoWords({
  url,
  name,
  width,
  height,
  page,
  accent,
  picked,
  onPick,
}: {
  url: string;
  name: string;
  width: number;
  height: number;
  page: OcrPage;
  accent: Accent;
  picked: number;
  onPick: (index: number) => void;
}) {
  const { t } = useI18n();
  const still = useStillMotion();
  const lines = page.paragraphs.flat();
  const words = wordsOf(page);
  const frame = useRef<HTMLDivElement>(null);

  // A tall photo scrolls in its frame; keep the picked word in sight.
  const word = words[picked];
  const middle = word ? word.y + word.h / 2 : null;
  useEffect(() => {
    const el = frame.current;
    if (!el || middle === null) return;
    const y = middle * el.scrollHeight;
    if (y < el.scrollTop + 24 || y > el.scrollTop + el.clientHeight - 24)
      el.scrollTo?.({ top: y - el.clientHeight / 2, behavior: still ? 'auto' : 'smooth' });
  }, [middle, still]);

  return (
    <div
      ref={frame}
      className="relative max-h-[34rem] overflow-y-auto rounded-2xl border border-line bg-canvas/60 shadow-soft"
      data-testid="photo-words"
      tabIndex={0}
      role="group"
      aria-label={t('ocr.foundWords', { name })}
    >
      <div className="relative w-full" style={{ aspectRatio: `${width} / ${height}` }}>
        <img src={url} alt="" draggable={false} className="block size-full" />
        {lines.map((line, i) => {
          const b = lineBox(line);
          return (
            <motion.span
              key={i}
              aria-hidden="true"
              data-part="line"
              className="pointer-events-none absolute origin-left rounded-[3px] mix-blend-multiply"
              style={{
                left: pct(b.x),
                top: pct(b.y),
                width: pct(b.w),
                height: pct(b.h),
                background: `color-mix(in srgb, var(--${accent}) 38%, white)`,
              }}
              initial={still ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{
                duration: 0.35,
                delay: 0.3 + (i / Math.max(1, lines.length)) * SWEEP_S,
                ease: 'easeOut',
              }}
            />
          );
        })}
        {words.map((w, i) => {
          const doubt = isUnsure(w);
          return (
            <button
              key={i}
              type="button"
              // "Check the next one" walks the doubtful words, so these stay out of the tab order.
              tabIndex={-1}
              data-word={w.text}
              data-unsure={doubt || undefined}
              aria-label={t(doubt ? 'ocr.checkWord' : 'ocr.findWord', { word: w.text })}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onPick(i)}
              className={`absolute cursor-pointer rounded-[3px] transition-shadow duration-150 ${
                i === picked
                  ? 'shadow-[0_0_0_3px_#2a2140,0_0_0_5px_#fff]'
                  : 'hover:shadow-[0_0_0_2px_#2a2140]'
              } ${doubt ? 'border-b-[3px] border-[#b45309] bg-[#ffc857]/50' : ''}`}
              style={{ left: pct(w.x), top: pct(w.y), width: pct(w.w), height: pct(w.h) }}
            />
          );
        })}
      </div>
    </div>
  );
}
