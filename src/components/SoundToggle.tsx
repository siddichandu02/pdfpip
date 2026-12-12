import { motion, useReducedMotion, type Transition } from 'framer-motion';
import { playSound, setSoundOn } from '../lib/sound';
import { useI18n } from '../i18n';
import { useSoundOn } from '../useSoundOn';

const spring: Transition = { type: 'spring', stiffness: 320, damping: 20 };

/**
 * Speaker in the header. When sound is on, two waves spring out of it; when
 * it is off, a little paper slash folds across.
 */
export function SoundToggle({ className = '' }: { className?: string }) {
  const on = useSoundOn();
  const { t: say } = useI18n();
  const reduced = useReducedMotion();
  const t = reduced ? { duration: 0.15 } : spring;

  const toggle = () => {
    const next = !on;
    setSoundOn(next);
    // Turning sound on answers with a tick, so you know it works.
    if (next) playSound('tick', { force: true });
  };

  return (
    <motion.button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={say('sound.label')}
      title={say(on ? 'sound.on' : 'sound.off')}
      whileTap={reduced ? undefined : { scale: 0.88 }}
      whileHover={reduced ? undefined : { scale: 1.06 }}
      transition={spring}
      className={`relative grid size-11 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:text-fg aria-pressed:text-fg ${className}`}
    >
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none">
        <path
          d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {[
          { d: 'M15.2 9.2a4 4 0 0 1 0 5.6', delay: 0 },
          { d: 'M17.8 6.8a7.4 7.4 0 0 1 0 10.4', delay: 0.06 },
        ].map((w) => (
          <motion.path
            key={w.d}
            d={w.d}
            stroke="var(--mint)"
            strokeWidth="1.9"
            strokeLinecap="round"
            initial={false}
            animate={
              on
                ? { pathLength: 1, opacity: 1, x: 0 }
                : { pathLength: reduced ? 1 : 0, opacity: 0, x: reduced ? 0 : -2 }
            }
            transition={{ ...t, delay: on && !reduced ? w.delay : 0 }}
          />
        ))}
        <motion.path
          d="M15.5 9.5l5 5"
          stroke="var(--coral)"
          strokeWidth="1.9"
          strokeLinecap="round"
          initial={false}
          animate={on ? { pathLength: reduced ? 1 : 0, opacity: 0 } : { pathLength: 1, opacity: 1 }}
          transition={t}
        />
      </svg>
    </motion.button>
  );
}
