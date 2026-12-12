/**
 * The languages the site speaks, and how the first one is picked: a choice
 * saved on this device wins, then the browser's own language list, then
 * English.
 */

export const LOCALES = [
  { code: 'en', name: 'English', english: 'English' },
  { code: 'es', name: 'Español', english: 'Spanish' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi' },
] as const;

export type Locale = (typeof LOCALES)[number]['code'];

export const DEFAULT_LOCALE: Locale = 'en';

/** Where the chosen language is kept on this device. */
export const LOCALE_KEY = 'pdfpip:language';

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((l) => l.code === value);
}

/** The first supported language in a browser list like ['es-MX', 'en-US']. */
export function matchLocale(wanted: readonly string[]): Locale | undefined {
  for (const tag of wanted) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (isLocale(base)) return base;
  }
  return undefined;
}

export function savedLocale(store: Storage | undefined = globalThis.localStorage): Locale | null {
  try {
    const value = store?.getItem(LOCALE_KEY);
    return isLocale(value) ? value : null;
  } catch {
    // Storage can be blocked (private mode, site data off).
    return null;
  }
}

export function saveLocale(locale: Locale, store: Storage | undefined = globalThis.localStorage) {
  try {
    store?.setItem(LOCALE_KEY, locale);
  } catch {
    // Nothing to keep then; the choice lasts until the tab closes.
  }
}

/** The language to start in on this visit. */
export function initialLocale(
  store: Storage | undefined = globalThis.localStorage,
  languages: readonly string[] = globalThis.navigator?.languages ?? [],
): Locale {
  return savedLocale(store) ?? matchLocale(languages) ?? DEFAULT_LOCALE;
}
