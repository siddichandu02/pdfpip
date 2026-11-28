import { useEffect, useState } from 'react';

const WAKE_EVENTS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];

/**
 * True once nobody has moved, typed or scrolled for `ms`. Any of those
 * resets it straight away. Off (always false) when `enabled` is false.
 */
export function useIdle(ms: number, enabled = true): boolean {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), ms);
    };
    const wake = () => {
      setIdle(false);
      arm();
    };
    arm();
    for (const name of WAKE_EVENTS) {
      window.addEventListener(name, wake, { passive: true, capture: true });
    }
    return () => {
      clearTimeout(timer);
      // Start fresh next time it is turned on.
      setIdle(false);
      for (const name of WAKE_EVENTS) {
        window.removeEventListener(name, wake, { capture: true });
      }
    };
  }, [ms, enabled]);

  return enabled && idle;
}
