import { motion } from 'framer-motion';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useI18n } from '../../i18n';
import {
  fitRect,
  isTiny,
  rectBetween,
  type Rect,
  type RedactBox,
} from '../../lib/pdf/redact-boxes';
import { useStillMotion } from '../../useStillMotion';
import type { PdfPages } from '../drop/preview';
import { usePageImage, usePageSize } from '../pages/pageView';

const PAGE_WIDTH = 820;
/** How far one arrow key moves or stretches a box, as a share of the page. */
const STEP = 0.008;

const CORNERS = ['nw', 'ne', 'sw', 'se'] as const;
type Corner = (typeof CORNERS)[number];

interface Point {
  x: number;
  y: number;
}

type Drag =
  | { kind: 'draw'; from: Point; rect: Rect }
  | { kind: 'move'; id: string; from: Point; start: Rect; rect: Rect }
  | { kind: 'size'; id: string; fixed: Point; rect: Rect };

interface RedactPageProps {
  pages: PdfPages;
  /** 1-based. */
  page: number;
  /** The boxes on this page. */
  boxes: readonly RedactBox[];
  selected: string | null;
  /** Show what is under the boxes. */
  peek: boolean;
  onSelect: (id: string | null) => void;
  onAdd: (rect: Rect) => void;
  onChange: (id: string, rect: Rect) => void;
  onRemove: (id: string) => void;
}

const oppositeOf = (r: Rect, corner: Corner): Point => ({
  x: corner.endsWith('w') ? r.x + r.w : r.x,
  y: corner.startsWith('n') ? r.y + r.h : r.y,
});

/**
 * One page to black out: drag across it to draw a box, drag a box to move it,
 * drag a corner to resize it. Every box is a button too, so the keyboard can do
 * all of it.
 */
export function RedactPage({
  pages,
  page,
  boxes,
  selected,
  peek,
  onSelect,
  onAdd,
  onChange,
  onRemove,
}: RedactPageProps) {
  const { t } = useI18n();
  const still = useStillMotion();
  const size = usePageSize(pages, page);
  const url = usePageImage(pages, page, PAGE_WIDTH);
  const sheet = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const at = (e: PointerEvent): Point => {
    const r = sheet.current?.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0
      ? { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
      : { x: 0, y: 0 };
  };
  const hold = (e: PointerEvent) => sheet.current?.setPointerCapture?.(e.pointerId);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const target = e.target as HTMLElement;
    const id = target.closest<HTMLElement>('[data-box]')?.dataset.box;
    const box = boxes.find((b) => b.id === id);
    const from = at(e);
    hold(e);
    if (!box) {
      onSelect(null);
      setDrag({ kind: 'draw', from, rect: { ...from, w: 0, h: 0 } });
      return;
    }
    onSelect(box.id);
    const rect = { x: box.x, y: box.y, w: box.w, h: box.h };
    const corner = target.dataset.corner as Corner | undefined;
    if (corner) setDrag({ kind: 'size', id: box.id, fixed: oppositeOf(rect, corner), rect });
    else setDrag({ kind: 'move', id: box.id, from, start: rect, rect });
  };

  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const to = at(e);
    if (drag.kind === 'draw') setDrag({ ...drag, rect: rectBetween(drag.from, to) });
    else if (drag.kind === 'size') setDrag({ ...drag, rect: rectBetween(drag.fixed, to) });
    else {
      const { start, from } = drag;
      setDrag({
        ...drag,
        rect: fitRect({ ...start, x: start.x + to.x - from.x, y: start.y + to.y - from.y }),
      });
    }
  };

  const onUp = () => {
    if (!drag) return;
    setDrag(null);
    if (drag.kind === 'draw') {
      if (!isTiny(drag.rect)) onAdd(drag.rect);
      return;
    }
    const box = boxes.find((b) => b.id === drag.id);
    const next = fitRect(drag.rect);
    if (box && (box.x !== next.x || box.y !== next.y || box.w !== next.w || box.h !== next.h))
      onChange(drag.id, next);
  };

  const onKey = (e: KeyboardEvent, box: RedactBox) => {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onRemove(box.id);
      return;
    }
    if (e.key === 'Escape') {
      onSelect(null);
      return;
    }
    const dx = e.key === 'ArrowLeft' ? -STEP : e.key === 'ArrowRight' ? STEP : 0;
    const dy = e.key === 'ArrowUp' ? -STEP : e.key === 'ArrowDown' ? STEP : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    const { x, y, w, h } = box;
    onChange(
      box.id,
      fitRect(e.shiftKey ? { x, y, w: w + dx, h: h + dy } : { x: x + dx, y: y + dy, w, h }),
    );
  };

  const place = (r: Rect) => ({
    left: `${r.x * 100}%`,
    top: `${r.y * 100}%`,
    width: `${r.w * 100}%`,
    height: `${r.h * 100}%`,
  });

  return (
    <div
      ref={sheet}
      data-testid="redact-page"
      data-page={page}
      className="relative mx-auto w-full cursor-crosshair overflow-hidden rounded-md bg-white shadow-[0_1px_2px_rgba(20,16,42,0.2),0_18px_40px_-18px_rgba(20,16,42,0.55)] ring-1 ring-black/10 select-none"
      // One finger draws; two fingers still zoom and scroll.
      style={{ aspectRatio: `${size.width} / ${size.height}`, touchAction: 'pinch-zoom' }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => setDrag(null)}
    >
      {url ? (
        <img
          src={url}
          alt={t('redact.pageAlt', { page })}
          className="absolute inset-0 size-full"
          draggable={false}
        />
      ) : (
        <div className="absolute inset-0 animate-pulse bg-black/5" />
      )}
      {boxes.map((box, i) => {
        const moving = drag && drag.kind !== 'draw' && drag.id === box.id ? drag.rect : box;
        const on = selected === box.id;
        return (
          <div
            key={box.id}
            data-box={box.id}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={t('redact.box', { n: i + 1, page })}
            aria-describedby="redact-keys"
            onFocus={() => onSelect(box.id)}
            onKeyDown={(e) => onKey(e, box)}
            className="absolute cursor-move outline-none focus-visible:z-10"
            style={{ ...place(moving), zIndex: on ? 5 : undefined }}
          >
            {/* The ink runs in from the left, like a marker stroke. */}
            <motion.span
              className="absolute inset-0 origin-left bg-black"
              initial={still ? false : { scaleX: 0 }}
              animate={{ scaleX: 1, opacity: peek ? 0.28 : 1 }}
              transition={{ duration: still ? 0 : 0.26, ease: [0.3, 0.7, 0.3, 1] }}
            />
            <span
              className={`pointer-events-none absolute -inset-[3px] rounded-[3px] border-2 transition-colors ${
                on ? 'border-[var(--pick)]' : peek ? 'border-black' : 'border-transparent'
              }`}
            />
            {on
              ? CORNERS.map((c) => (
                  <span
                    key={c}
                    data-corner={c}
                    aria-hidden="true"
                    className={`absolute grid size-7 place-items-center pointer-coarse:size-9 ${
                      c.startsWith('n') ? 'top-0 -translate-y-1/2' : 'bottom-0 translate-y-1/2'
                    } ${
                      c.endsWith('w') ? 'left-0 -translate-x-1/2' : 'right-0 translate-x-1/2'
                    } ${c === 'nw' || c === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize'}`}
                  >
                    <span className="pointer-events-none size-3 rounded-full border-2 border-[var(--pick)] bg-white" />
                  </span>
                ))
              : null}
          </div>
        );
      })}
      {drag?.kind === 'draw' ? (
        <div
          data-testid="redact-draft"
          className="pointer-events-none absolute bg-black/75"
          style={place(drag.rect)}
        />
      ) : null}
    </div>
  );
}
