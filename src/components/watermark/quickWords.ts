import type { Locale } from '../../i18n';

/**
 * Ready-made words in each language. The PDF's built-in font has no
 * Devanagari letters, so Hindi keeps the English words it can write.
 */
const PRESET_WORDS: Record<Locale, readonly string[]> = {
  en: ['CONFIDENTIAL', 'DRAFT', 'COPY', 'SAMPLE', 'DO NOT COPY'],
  es: ['CONFIDENCIAL', 'BORRADOR', 'COPIA', 'MUESTRA', 'NO COPIAR'],
  hi: ['CONFIDENTIAL', 'DRAFT', 'COPY', 'SAMPLE', 'DO NOT COPY'],
};
export const quickWords = (locale: Locale) => PRESET_WORDS[locale];
