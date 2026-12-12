import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { cameFromShare, onLaunchFiles, takeSharedFiles, type Arrival } from '../../lib/incoming';
import { useI18n, type I18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import {
  HoveredToolContext,
  PageDropContext,
  SetHoveredToolContext,
  isFileDrag,
  peekItems,
  type DragPeek,
} from './pageDrag';
import { sortFiles, type Sorted } from './suggest';

/**
 * Lets a file be dragged anywhere on the home page. While it hovers, tool
 * cards that can open it lift and glow and the rest step back. A drop on a
 * glowing card opens that tool; a drop anywhere else lands in the hero.
 */
export function PageDrop({ children, onLanded }: { children: ReactNode; onLanded?: () => void }) {
  const still = useStillMotion();
  const { t, tn } = useI18n();
  const [peek, setPeek] = useState<DragPeek | null>(null);
  const [sorted, setSortedState] = useState<Sorted | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const depth = useRef(0);
  const watchdog = useRef<number | undefined>(undefined);
  const landed = useRef(onLanded);
  useEffect(() => {
    landed.current = onLanded;
  }, [onLanded]);

  const [arrival, setArrival] = useState<Arrival | null>(null);
  const { search } = useLocation();
  const navigate = useNavigate();

  const setSorted = useCallback((next: Sorted | null) => {
    setSortedState(next);
    setArrival(null);
  }, []);

  // Files from another app land in the hero just like a drop.
  const arrive = useCallback((files: File[], how: Arrival) => {
    if (!files.length) return;
    setSortedState(sortFiles(files));
    setArrival(how);
    landed.current?.();
  }, []);

  // Shared from another app's share sheet: sw.js kept them on this device.
  const shared = cameFromShare(search);
  const tookShared = useRef(false);
  useEffect(() => {
    // Once per visit (React may run effects twice in development).
    if (!shared || tookShared.current) return;
    tookShared.current = true;
    void takeSharedFiles()
      .then((files) => arrive(files, 'shared'))
      .catch(() => {})
      // Drop the marker so a reload does not look for them again.
      .finally(() => navigate('/', { replace: true }));
  }, [shared, arrive, navigate]);

  // Opened with the installed app from the desktop.
  useEffect(() => onLaunchFiles((files) => arrive(files, 'opened')), [arrive]);

  useEffect(() => {
    const end = () => {
      depth.current = 0;
      window.clearTimeout(watchdog.current);
      setPeek(null);
    };
    // Browsers keep firing dragover while a drag is over the page, so if it
    // stops (a drag cancelled outside the window) the page settles back.
    const arm = () => {
      window.clearTimeout(watchdog.current);
      watchdog.current = window.setTimeout(end, 600);
    };
    const enter = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      depth.current += 1;
      setPeek(peekItems(e.dataTransfer?.items));
      arm();
    };
    const over = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      if (e.dataTransfer && !e.defaultPrevented) e.dataTransfer.dropEffect = 'copy';
      arm();
    };
    const leave = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) end();
    };
    const drop = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      const handled = e.defaultPrevented;
      e.preventDefault();
      end();
      if (handled) return;
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (!files.length) return;
      setSortedState(sortFiles(files));
      setArrival(null);
      landed.current?.();
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    window.addEventListener('dragend', end);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      window.removeEventListener('dragend', end);
      window.clearTimeout(watchdog.current);
    };
  }, []);

  const value = useMemo(
    () => ({ peek, sorted, setSorted, arrival }),
    [peek, sorted, setSorted, arrival],
  );
  const usable = peek ? peek.pdf + peek.image + peek.unknown : 0;

  return (
    <PageDropContext.Provider value={value}>
      <SetHoveredToolContext.Provider value={setHovered}>
        <HoveredToolContext.Provider value={hovered}>{children}</HoveredToolContext.Provider>
      </SetHoveredToolContext.Provider>
      <AnimatePresence>
        {peek ? (
          <motion.div
            key="page-drop"
            data-testid="page-drop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: still ? 0.1 : 0.2 }}
            className="pointer-events-none fixed inset-0 z-40"
            aria-hidden="true"
          >
            {/* A soft glow around the window edge, so the whole page reads as a target. */}
            <div className="absolute inset-0 opacity-60 shadow-[inset_0_0_0_3px_var(--violet),inset_0_0_120px_-20px_var(--violet)]" />
            <motion.p
              initial={still ? false : { y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className="absolute inset-x-4 bottom-6 mx-auto w-fit max-w-[calc(100%-2rem)] rounded-full border border-line-strong bg-surface-strong px-5 py-3 text-center text-sm font-semibold shadow-lifted backdrop-blur-xl sm:text-base"
            >
              {usable
                ? t('pageDrop.hint', { what: describePeek(peek, t, tn) })
                : t('pageDrop.cantOpen')}
            </motion.p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </PageDropContext.Provider>
  );
}

/** "the PDF", "3 photos", "the PDF and 2 photos": what is being dragged in. */
function describePeek(p: DragPeek, t: I18n['t'], tn: I18n['tn']): string {
  const pdfs = p.pdf ? tn('pageDrop.pdfs', p.pdf) : '';
  const images = p.image ? tn('pageDrop.photos', p.image) : '';
  if (pdfs && images) return t('hero.both', { pdfs, images });
  return pdfs || images || tn('pageDrop.files', Math.max(p.unknown, 1));
}
