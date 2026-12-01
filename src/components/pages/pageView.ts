import { useEffect, useState, type RefObject } from 'react';
import type { PdfPages } from '../drop/preview';

export const A4 = { width: 595.28, height: 841.89 };

/** A page's shown size in points, A4 until pdf.js answers. */
export function usePageSize(pages: PdfPages, page: number) {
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
export function usePageImage(pages: PdfPages, page: number, width: number) {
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

/** The box's width in CSS pixels, kept up to date. */
export function useBoxWidth(ref: RefObject<HTMLElement | null>) {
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
