import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState, type CSSProperties } from 'react';
import type { PdfPages } from '../drop/preview';
import {
  FONT_SIZES,
  edgeGap,
  type NumberOptions,
  type NumberPosition,
} from '../../lib/pdf/number-format';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from '../ui/accent';

const A4 = { width: 595.28, height: 841.89 };

/** A page's shown size in points, A4 until pdf.js answers. */
function usePageSize(pages: PdfPages, page: number) {
  const [held, setHeld] = useState<{ key: string; size: typeof A4 } | null>(null);
  const key = `${page}`;
  useEffect(() => {
    let alive = true;
    pages.size?.(page).then(
      (s) => {
        if (alive && s.width > 0 && s.height > 0) setHeld({ key: `${page}`, size: s });
      },
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [pages, page]);
  return held?.key === key ? held.size : A4;
}

/** The page drawn about `width` px wide; null while it draws. */
function usePageImage(pages: PdfPages, page: number, width: number) {
  const [held, setHeld] = useState<{ page: number; url: string } | null>(null);
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    pages.render(page, width).then(
      (u) => {
        made = u;
        if (alive && u) setHeld({ page, url: u });
        else if (u) URL.revokeObjectURL(u);
      },
      () => {},
    );
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [pages, page, width]);
  return held?.page === page ? held.url : null;
}

/** CSS for a label at `position`, scaled with the page box (a size container). */
function labelStyle(
  position: NumberPosition,
  options: NumberOptions,
  size: { width: number; height: number },
): CSSProperties {
  const gap = edgeGap(size.width, size.height);
  const fontPt = FONT_SIZES[options.size];
  const [row, col] = position.split('-');
  const inset = (gap / size.width) * 100;
  const down = (gap / size.height) * 100;
  return {
    fontSize: `${(fontPt / size.width) * 100}cqw`,
    lineHeight: 1,
    left: col === 'left' ? `${inset}%` : col === 'center' ? '50%' : undefined,
    right: col === 'right' ? `${inset}%` : undefined,
    // The real label sits on its baseline `gap` from the edge; the box here
    // is one line tall, so pull it down by the descender.
    bottom:
      row === 'bottom' ? `calc(${down}% - ${(fontPt * 0.2 * 100) / size.width}cqw)` : undefined,
    top: row === 'top' ? `calc(${down}% - ${(fontPt * 0.06 * 100) / size.width}cqw)` : undefined,
    translate: col === 'center' ? '-50% 0' : undefined,
  };
}

/**
 * One big page with its number stamped on in the chosen corner, style and
 * size, so the result is visible before anything is saved. Every change
 * re-stamps the label with a small thunk.
 */
export function NumberPreview({
  pages,
  page,
  label,
  options,
  accent,
}: {
  pages: PdfPages;
  /** 1-based page to show. */
  page: number;
  label: string | null;
  options: NumberOptions;
  accent: Accent;
}) {
  const still = useStillMotion();
  const size = usePageSize(pages, page);
  const url = usePageImage(pages, page, 520);
  const stampKey = `${page}|${label}|${options.position}|${options.size}`;

  return (
    <div className="flex justify-center">
      <div
        data-testid="number-preview"
        className="relative w-full max-w-[22rem] overflow-hidden rounded-md bg-white shadow-[0_1px_2px_rgba(20,16,42,0.2),0_18px_40px_-18px_rgba(20,16,42,0.55)] ring-1 ring-black/10"
        style={{ aspectRatio: `${size.width} / ${size.height}`, containerType: 'inline-size' }}
      >
        {url ? (
          <img src={url} alt="" className="size-full object-contain" draggable={false} />
        ) : (
          <div className="size-full animate-pulse bg-black/5" />
        )}
        <AnimatePresence initial={false}>
          {label ? (
            <motion.span
              key={stampKey}
              data-testid="preview-label"
              data-position={options.position}
              className="absolute font-[Helvetica,Arial,sans-serif] whitespace-nowrap text-[#29263a]"
              style={labelStyle(options.position, options, size)}
              initial={still ? { opacity: 0 } : { opacity: 0, scale: 1.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.08 } }}
              transition={
                still ? { duration: 0.15 } : { type: 'spring', stiffness: 640, damping: 22 }
              }
            >
              {label}
              {still ? null : (
                <motion.span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-[0.6em] rounded-full border-2"
                  style={{ borderColor: `var(--${accent})` }}
                  initial={{ opacity: 0.9, scale: 0.6 }}
                  animate={{ opacity: 0, scale: 1.5 }}
                  transition={{ duration: 0.5, ease: 'easeOut', delay: 0.06 }}
                />
              )}
            </motion.span>
          ) : null}
        </AnimatePresence>
        {label ? null : (
          <span className="absolute inset-x-0 bottom-[6%] mx-auto w-fit rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white">
            No number on this page
          </span>
        )}
      </div>
    </div>
  );
}
