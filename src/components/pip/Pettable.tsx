import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import { useRef, useState, type ReactNode } from 'react';
import { playSound } from '../../lib/sound';
import { useStillMotion } from '../../useStillMotion';
import { addPet } from './pets';

interface Heart {
  id: number;
  drift: number;
}

/** How long Pip stays in its flip (and celebrate pose) after a burst of pets. */
const FLIP_MS = 1100;

/**
 * Lets the pointer pet Pip: a small squash and hop with a paper heart each
 * time, and a full backflip after a quick burst of pets. Purely a bit of
 * fun, so it stays out of the tab order and away from screen readers.
 */
export function Pettable({
  children,
  className = '',
}: {
  children: (state: { flipping: boolean }) => ReactNode;
  className?: string;
}) {
  const still = useStillMotion();
  const body = useAnimationControls();
  const recent = useRef<number[]>([]);
  const nextId = useRef(0);
  const [hearts, setHearts] = useState<Heart[]>([]);
  const [flipping, setFlipping] = useState(false);

  const pet = () => {
    const { recent: kept, flip } = addPet(recent.current, Date.now());
    recent.current = kept;
    const id = nextId.current++;
    setHearts((h) => [...h.slice(-5), { id, drift: (Math.random() - 0.5) * 28 }]);
    setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 900);

    if (flip) {
      setFlipping(true);
      setTimeout(() => setFlipping(false), FLIP_MS);
      playSound('chime');
      if (!still) {
        void body.start({
          y: [0, -26, -26, 0],
          rotate: [0, -180, -360, -360],
          transition: { duration: 0.8, times: [0, 0.4, 0.75, 1], ease: 'easeInOut' },
        });
      }
      return;
    }
    playSound('pop');
    if (!still) {
      void body.start({
        y: [0, -7, 0],
        scaleY: [1, 0.86, 1.06, 1],
        scaleX: [1, 1.1, 0.96, 1],
        transition: { duration: 0.38, ease: 'easeOut' },
      });
    }
  };

  return (
    <div
      data-testid="pet-pip"
      data-flipping={flipping || undefined}
      onClick={pet}
      className={`pointer-events-auto relative cursor-pointer select-none ${className}`}
    >
      <motion.div
        className="h-full"
        style={{ originX: 0.5, originY: 0.6 }}
        animate={body}
        // A rotate that ends at -360 should rest at 0 for the next flip.
        onAnimationComplete={() => body.set({ rotate: 0 })}
      >
        {children({ flipping })}
      </motion.div>
      <AnimatePresence>
        {hearts.map((h) => (
          <motion.svg
            key={h.id}
            data-part="heart"
            viewBox="0 0 20 18"
            className="pointer-events-none absolute top-0 left-1/2 h-4 w-4 -translate-x-1/2"
            initial={still ? { opacity: 0 } : { opacity: 0, y: 0, x: 0, scale: 0.4 }}
            animate={
              still
                ? { opacity: 1 }
                : { opacity: [0, 1, 1, 0], y: -40, x: h.drift, scale: 1, rotate: h.drift / 2 }
            }
            exit={{ opacity: 0 }}
            transition={{ duration: still ? 0.2 : 0.85, ease: 'easeOut' }}
          >
            {/* Folded paper heart: two halves, one in shade. */}
            <path d="M10 17 L1.5 8 A4.6 4.6 0 0 1 10 3.5 Z" fill="var(--coral)" />
            <path
              d="M10 17 L18.5 8 A4.6 4.6 0 0 0 10 3.5 Z"
              fill="color-mix(in srgb, var(--coral) 72%, #1b1033)"
            />
          </motion.svg>
        ))}
      </AnimatePresence>
    </div>
  );
}
