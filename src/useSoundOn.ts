import { useSyncExternalStore } from 'react';
import { soundOn, subscribeSound } from './lib/sound';

/** Whether sound effects are on, kept in step across the page. */
export function useSoundOn() {
  return useSyncExternalStore(subscribeSound, soundOn, () => false);
}
