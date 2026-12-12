/**
 * Fetches a language's wording. English is part of the main bundle; the others
 * are small chunks fetched the first time someone picks them.
 */
import type { Locale } from './locales';
import { en, type Messages } from './messages/en';
import type { Translation } from './translate';

const loaders: Record<Locale, () => Promise<Translation<Messages>>> = {
  en: () => Promise.resolve(en),
  es: () => import('./messages/es').then((m) => m.es),
  hi: () => import('./messages/hi').then((m) => m.hi),
};

const loaded = new Map<Locale, Translation<Messages>>([['en', en]]);

/** Wording already on this device, if any, without waiting. */
export const loadedMessages = (locale: Locale) => loaded.get(locale);

export async function loadMessages(locale: Locale): Promise<Translation<Messages>> {
  const ready = loaded.get(locale);
  if (ready) return ready;
  const messages = await loaders[locale]();
  loaded.set(locale, messages);
  return messages;
}
