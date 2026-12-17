import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../i18n';
import { TOOLS } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { Pip } from '../pip/Pip';
import type { PipPose } from '../pip/Pip';
import { Button } from '../ui';
import { isFirstVisit, markTourSeen } from './firstVisit';
import { STOPS, type Stop } from './stops';
import { onTourRequest, takeTourRequest } from './tourRequest';

const POSE: Record<Stop, PipPose> = { drop: 'hold', tools: 'sit', check: 'wave' };

/** Waits for the headline and drop zone to land before the first stop shows. */
const START_DELAY_MS = 1200;
/** Room kept between the card, the lit area and the screen edges. */
const GAP = 14;
const EDGE = 12;
const PAD = 8;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const target = (stop: Stop) => document.querySelector<HTMLElement>(`[data-tour="${stop}"]`);

function measure(stop: Stop): Box | null {
  const el = target(stop);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {
    top: r.top - PAD,
    left: r.left - PAD,
    width: r.width + PAD * 2,
    height: r.height + PAD * 2,
  };
}

/** Below the lit area if it fits, else above, else docked to the bottom of the screen. */
function place(box: Box, card: { width: number; height: number }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.min(
    Math.max(box.left + box.width / 2 - card.width / 2, EDGE),
    Math.max(vw - card.width - EDGE, EDGE),
  );
  const below = box.top + box.height + GAP;
  if (below + card.height <= vh - EDGE) return { top: below, left, side: 'below' as const };
  const above = box.top - GAP - card.height;
  if (above >= EDGE) return { top: above, left, side: 'above' as const };
  return { top: vh - card.height - EDGE, left, side: 'docked' as const };
}

/**
 * A three step tour of the home page for first visits: where to drop a file,
 * where every tool lives, and how to check that nothing is uploaded. It dims
 * the page around the part it talks about, can be skipped at any point
 * (Escape works too) and does not come back once seen. "Show me around" in
 * the footer plays it again.
 */
export function HomeTour() {
  const { t, tn } = useI18n();
  const still = useStillMotion();
  const titleId = useId();
  const [step, setStep] = useState<number | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [card, setCard] = useState({ width: 320, height: 220 });
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const stop = step === null ? null : STOPS[step];

  const open = useCallback(() => {
    returnTo.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setStep(0);
  }, []);

  useEffect(() => {
    // Asked for from another page: start as soon as the page is up.
    const asked = takeTourRequest();
    if (!asked && !isFirstVisit()) return;
    const timer = setTimeout(open, asked ? 0 : START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(
    () =>
      onTourRequest(() => {
        takeTourRequest();
        open();
      }),
    [open],
  );

  const close = useCallback(() => {
    markTourSeen();
    setStep(null);
    setBox(null);
    returnTo.current?.focus({ preventScroll: true });
  }, []);

  // Bring the stop into view, then follow it while the page scrolls or resizes.
  useLayoutEffect(() => {
    if (!stop) return;
    target(stop)?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setBox(measure(stop)));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [stop, still]);

  // The card's own size decides where it fits.
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const size = () => setCard({ width: el.offsetWidth, height: el.offsetHeight });
    size();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(size);
    watch.observe(el);
    return () => watch.disconnect();
  }, [stop]);

  useEffect(() => {
    if (stop) headingRef.current?.focus({ preventScroll: true });
  }, [stop]);

  useEffect(() => {
    if (!stop) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stop, close]);

  if (step === null || !stop) return null;
  const last = step === STOPS.length - 1;
  const spot = place(box ?? { top: 0, left: 0, width: 0, height: 0 }, card);
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 220, damping: 28 };

  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[80]"
      data-testid="home-tour"
      data-stop={stop}
    >
      {box ? (
        <motion.div
          aria-hidden="true"
          className="absolute top-0 left-0 rounded-[1.5rem] shadow-[0_0_0_200vmax_rgb(11_11_26/0.55)] ring-2 ring-violet/80"
          initial={false}
          animate={{ x: box.left, y: box.top, width: box.width, height: box.height }}
          transition={spring}
        />
      ) : null}
      <motion.div
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        className="pointer-events-auto absolute top-0 left-0 w-[min(22rem,calc(100vw-1.5rem))] rounded-panel border border-line bg-canvas-raised p-5 pt-6 shadow-lifted"
        initial={false}
        // Moved with transforms, not top/left, so the slide is not a layout shift.
        animate={{ x: spot.left, y: spot.top, opacity: box ? 1 : 0 }}
        transition={spring}
        data-side={spot.side}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={stop}
            className="absolute -top-14 left-4 h-16 w-16"
            initial={still ? { opacity: 0 } : { y: 20, opacity: 0, rotate: 8 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            exit={still ? { opacity: 0 } : { y: 16, opacity: 0 }}
            transition={
              still ? { duration: 0.15 } : { type: 'spring', stiffness: 380, damping: 20 }
            }
          >
            <Pip pose={POSE[stop]} className="h-full w-full" />
          </motion.div>
        </AnimatePresence>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
          <span className="flex gap-1" aria-hidden="true">
            {STOPS.map((s, i) => (
              <span
                key={s}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${i === step ? 'w-5 bg-violet' : 'w-1.5 bg-fg/20'}`}
              />
            ))}
          </span>
          <span className="ml-1">{t('tour.step', { step: step + 1, total: STOPS.length })}</span>
        </p>
        <h2
          id={titleId}
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 font-display text-xl leading-snug font-bold tracking-tight outline-none"
        >
          {t(`tour.${stop}.title`)}
        </h2>
        <p className="mt-1.5 text-[0.95rem] leading-relaxed text-muted">
          {stop === 'tools' ? tn('tour.tools.body', TOOLS.length) : t(`tour.${stop}.body`)}
        </p>
        <div className="mt-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={close}
            className="tap rounded-lg text-sm font-semibold text-muted transition-colors hover:text-fg"
          >
            {t('tour.skip')}
          </button>
          <div className="flex items-center gap-2">
            {step > 0 ? (
              <Button variant="ghost" size="sm" onClick={() => setStep(step - 1)}>
                {t('tour.back')}
              </Button>
            ) : null}
            <Button size="sm" onClick={() => (last ? close() : setStep(step + 1))}>
              {last ? t('tour.done') : t('tour.next')}
            </Button>
          </div>
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}
