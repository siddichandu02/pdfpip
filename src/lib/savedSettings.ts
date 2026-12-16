import { RECENT_KEY } from '../components/palette/recent';
import { OPENED_KEY } from '../components/tools/opened';
import { INSTALL_LATER_KEY } from '../offline/install';
import { STORAGE_KEY as THEME_KEY } from '../theme/theme';
import { TOUR_KEY } from '../components/tour/firstVisit';
import { BADGES_KEY } from './badges';
import { SOUND_KEY } from './sound';

export type SettingName =
  'theme' | 'sound' | 'recent' | 'opened' | 'installLater' | 'badges' | 'tour';

/** Every small setting the site remembers, in this browser only. Pages word them by `name`. */
export const SAVED_SETTINGS: readonly { key: string; name: SettingName }[] = [
  { key: THEME_KEY, name: 'theme' },
  { key: SOUND_KEY, name: 'sound' },
  { key: RECENT_KEY, name: 'recent' },
  { key: OPENED_KEY, name: 'opened' },
  { key: INSTALL_LATER_KEY, name: 'installLater' },
  { key: BADGES_KEY, name: 'badges' },
  { key: TOUR_KEY, name: 'tour' },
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
