import { RECENT_KEY } from '../components/palette/recent';
import { OPENED_KEY } from '../components/tools/opened';
import { INSTALL_LATER_KEY } from '../offline/install';
import { STORAGE_KEY as THEME_KEY } from '../theme/theme';
import { SOUND_KEY } from './sound';

/** Every small setting the site remembers, in this browser only. */
export const SAVED_SETTINGS: readonly { key: string; label: string }[] = [
  { key: THEME_KEY, label: 'Light or dark theme' },
  { key: SOUND_KEY, label: 'Sound effects on' },
  { key: RECENT_KEY, label: 'Tools you opened lately' },
  { key: OPENED_KEY, label: 'New tools you have already tried' },
  { key: INSTALL_LATER_KEY, label: 'When you said "not now" to installing' },
];

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The settings this browser has saved right now. */
export function savedSettings(store: Storage | null = storage()) {
  if (!store) return [];
  return SAVED_SETTINGS.filter(({ key }) => {
    try {
      return store.getItem(key) !== null;
    } catch {
      return false;
    }
  });
}

/** Removes every saved setting. Returns how many were removed. */
export function forgetSettings(store: Storage | null = storage()): number {
  const found = savedSettings(store);
  for (const { key } of found) {
    try {
      store?.removeItem(key);
    } catch {
      // Blocked storage: nothing was saved there anyway.
    }
  }
  return found.length;
}
