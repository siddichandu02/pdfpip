import { AnimatePresence, motion } from 'framer-motion';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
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
  const box = useRef<HTMLDivElement>(null);
  const width = useBoxWidth(box);
  const stampKey = `${page}|${label}|${options.position}|${options.size}`;

  const face = (stamp: boolean) => (
    <>
      {url ? (
        <img src={url} alt="" className="size-full object-contain" draggable={false} />
      ) : (
        <div className="size-full animate-pulse bg-black/5" />
      )}
      <AnimatePresence initial={false}>
        {label ? (
          <motion.span
            key={stampKey}
            data-testid={stamp ? 'preview-label' : undefined}
            data-position={stamp ? options.position : undefined}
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
            {still || !stamp ? null : (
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
    </>
  );

  const height = width * (size.height / size.width);
  const spot = label && width ? labelCentre(options, label, size, width, height) : null;

  return (
    <div className="flex justify-center">
      <div className="relative w-full max-w-[22rem]">
        <div
          ref={box}
          data-testid="number-preview"
          className="relative w-full overflow-hidden rounded-md bg-white shadow-[0_1px_2px_rgba(20,16,42,0.2),0_18px_40px_-18px_rgba(20,16,42,0.55)] ring-1 ring-black/10"
          style={{ aspectRatio: `${size.width} / ${size.height}`, containerType: 'inline-size' }}
        >
          {face(true)}
          {label ? null : (
            <span className="absolute inset-x-0 bottom-[6%] mx-auto w-fit rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white">
              No number on this page
            </span>
          )}
        </div>
        {spot ? (
          <Loupe
            accent={accent}
            spot={spot}
            row={options.position.startsWith('top') ? 'top' : 'bottom'}
            width={width}
            height={height}
            still={still}
          >
            <div
              className="relative bg-white"
              style={{ width, height, containerType: 'inline-size' }}
            >
              {face(false)}
            </div>
          </Loupe>
        ) : null}
      </div>
    </div>
  );
}

const ZOOM = 3;
const LOUPE = 116;

/** The box's width in CSS pixels, kept up to date. */
function useBoxWidth(ref: RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(el.getBoundingClientRect().width);
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/** Roughly where the middle of the label sits, in px from the box's top left. */
function labelCentre(
  options: NumberOptions,
  label: string,
  size: { width: number; height: number },
  width: number,
  height: number,
) {
  const k = width / size.width;
  const gap = edgeGap(size.width, size.height) * k;
  const font = FONT_SIZES[options.size] * k;
  const text = label.length * font * 0.55;
  const [row, col] = options.position.split('-');
  const x = col === 'left' ? gap + text / 2 : col === 'right' ? width - gap - text / 2 : width / 2;
  const y = row === 'bottom' ? height - gap - font * 0.36 : gap + font * 0.36;
  return { x, y };
}

/**
 * A round magnifier that floats over the page next to the number, so the
 * real-size label (tiny on a small preview) can be read.
 */
function Loupe({
  accent,
  spot,
  row,
  width,
  height,
  still,
  children,
}: {
  accent: Accent;
  spot: { x: number; y: number };
  row: 'top' | 'bottom';
  width: number;
  height: number;
  still: boolean;
  children: ReactNode;
}) {
  const r = LOUPE / 2;
  const left = Math.min(width - LOUPE + 10, Math.max(-10, spot.x - r));
  const top =
    row === 'bottom' ? Math.max(0, spot.y - LOUPE - 18) : Math.min(height - LOUPE, spot.y + 18);
  return (
    <motion.div
      aria-hidden="true"
      data-testid="number-loupe"
      className="pointer-events-none absolute overflow-hidden rounded-full border-[3px] bg-white shadow-[0_10px_30px_-8px_rgba(20,16,42,0.55)]"
      style={{ width: LOUPE, height: LOUPE, borderColor: `var(--${accent})` }}
      initial={false}
      animate={{ left, top }}
      transition={still ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 26 }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          transform: `translate(${r - spot.x * ZOOM}px, ${r - spot.y * ZOOM}px) scale(${ZOOM})`,
        }}
      >
        {children}
      </div>
    </motion.div>
  );
}
