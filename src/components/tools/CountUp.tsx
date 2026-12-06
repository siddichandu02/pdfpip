import { animate, motion, useAnimationControls } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useStillMotion } from '../../useStillMotion';

interface CountUpProps {
  value: number;
  className?: string;
  /** Seconds for the whole count. */
  duration?: number;
}

/**
 * A number that counts up from zero the first time it scrolls into view, then
 * gives one small hop. If it is already on screen when the page opens, or
 * motion should stay still, it just shows the number.
 */
export function CountUp({ value, className = '', duration = 0.9 }: CountUpProps) {
  const still = useStillMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  const hop = useAnimationControls();
  const done = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || still || done.current) {
      setShown(value);
      return;
    }
    // Only worth counting when it starts below the fold.
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight || typeof IntersectionObserver === 'undefined') {
      done.current = true;
      setShown(value);
      return;
    }
    setShown(0);
    let stop: (() => void) | undefined;
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        done.current = true;
        const run = animate(0, value, {
          duration,
          ease: [0.16, 1, 0.3, 1],
          onUpdate: (n) => setShown(Math.round(n)),
          onComplete: () => {
            void hop.start({
              scale: [1, 1.22, 1],
              transition: { type: 'spring', stiffness: 520, damping: 14 },
            });
          },
        });
        stop = () => run.stop();
      },
      { threshold: 1 },
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      stop?.();
      setShown(value);
    };
  }, [value, still, duration, hop]);

  return (
    <motion.span ref={ref} animate={hop} className={`inline-block ${className}`}>
      {shown}
    </motion.span>
  );
}
