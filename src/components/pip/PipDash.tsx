import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { isTyping } from '../../lib/isTyping';
import { playSound } from '../../lib/sound';
import { watchForWord } from '../../lib/typedWord';
import { useStillMotion } from '../../useStillMotion';
import { Pip } from './Pip';

/** The secret word. Typed anywhere outside a text field, it calls Pip over. */
export const SECRET_WORD = 'pip';

/** Run in, stop to say hi, run off. Seconds. */
const RUN_IN = 1.1;
const SAY_HI = 1.9;
const RUN_OFF = 1;
const TOTAL_MS = (RUN_IN + SAY_HI + RUN_OFF) * 1000;
const STILL_MS = 2600;

/** Little paper bits kicked up behind Pip as it runs. */
const BITS = [
  { at: 12, color: 'var(--sunshine)', spin: 120 },
  { at: 24, color: 'var(--sky)', spin: -160 },
  { at: 34, color: 'var(--mint)', spin: 200 },
  { at: 62, color: 'var(--violet)', spin: -120 },
  { at: 74, color: 'var(--coral)', spin: 160 },
  { at: 86, color: 'var(--sunshine)', spin: -200 },
];

/**
 * A small secret: type "pip" anywhere (not in a text field) and Pip runs in
 * along the bottom of the screen, waves hello and runs off. With reduced
 * motion it just appears, waves and fades.
 */
export function PipDash() {
  const { t } = useI18n();
  const still = useStillMotion();
  const [run, setRun] = useState(0);
  const [showing, setShowing] = useState(false);
  const [waving, setWaving] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    const feed = watchForWord(SECRET_WORD);
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (isTyping(document.activeElement)) return;
      if (!feed(e.key) || busy.current) return;
      busy.current = true;
      setRun((n) => n + 1);
      setShowing(true);
      playSound('chime');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!run) return;
    const timers = still
      ? [setTimeout(() => setWaving(true), 0)]
      : [
          setTimeout(() => setWaving(true), RUN_IN * 1000),
          setTimeout(() => setWaving(false), (RUN_IN + SAY_HI) * 1000),
        ];
    timers.push(
      setTimeout(
        () => {
          setWaving(false);
          busy.current = false;
          setShowing(false);
        },
        still ? STILL_MS : TOTAL_MS,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [run, still]);

  const times = [0, RUN_IN, RUN_IN + SAY_HI, RUN_IN + SAY_HI + RUN_OFF].map(
    (t) => t / (RUN_IN + SAY_HI + RUN_OFF),
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] h-36 overflow-hidden sm:h-44">
      <p role="status" className="sr-only">
        {showing ? t('home.pipRanBy') : ''}
      </p>
      <AnimatePresence>
        {showing ? (
          <motion.div
            key={run}
            data-testid="pip-dash"
            data-waving={waving}
            className="absolute bottom-3 h-24 w-24 sm:h-32 sm:w-32"
            style={{ left: still ? 'calc(50% - 3rem)' : 0 }}
            initial={still ? { opacity: 0 } : { x: '-8rem' }}
            animate={
              still
                ? { opacity: 1 }
                : { x: ['-8rem', 'calc(50vw - 4rem)', 'calc(50vw - 4rem)', 'calc(100vw + 2rem)'] }
            }
            exit={{ opacity: 0, transition: { duration: still ? 0.3 : 0 } }}
            transition={
              still
                ? { duration: 0.3 }
                : { duration: TOTAL_MS / 1000, times, ease: ['easeOut', 'linear', 'easeIn'] }
            }
          >
            <AnimatePresence>
              {waving ? (
                <motion.div
                  key="hi"
                  className="absolute -top-9 left-1/2 rounded-2xl rounded-bl-sm border border-line-strong bg-canvas-raised px-3 py-1.5 font-display text-sm font-bold whitespace-nowrap text-fg shadow-soft"
                  initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.5, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: still ? 1 : 0.6 }}
                  transition={
                    still ? { duration: 0.2 } : { type: 'spring', stiffness: 500, damping: 22 }
                  }
                  style={{ originX: 0, originY: 1 }}
                >
                  {t('home.pipFound')}
                </motion.div>
              ) : null}
            </AnimatePresence>
            <Pip pose={waving ? 'wave' : 'celebrate'} className="h-full w-full" />
          </motion.div>
        ) : null}
      </AnimatePresence>
      {showing && !still
        ? BITS.map((b, i) => (
            <motion.span
              key={`${run}-${i}`}
              aria-hidden="true"
              className="absolute bottom-4 h-2.5 w-2 rounded-[2px]"
              style={{ left: `${b.at}%`, background: b.color }}
              initial={{ opacity: 0, y: 0, rotate: 0 }}
              animate={{ opacity: [0, 1, 1, 0], y: [0, -46, -30, 10], rotate: b.spin }}
              transition={{
                duration: 0.9,
                // Each bit flies up as Pip passes it, on the way in or out.
                delay:
                  b.at < 50 ? (b.at / 50) * RUN_IN : RUN_IN + SAY_HI + ((b.at - 50) / 50) * RUN_OFF,
                ease: 'easeOut',
              }}
            />
          ))
        : null}
    </div>
  );
}
