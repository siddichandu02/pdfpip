/** A language the reader can be given. `code` is Tesseract's own short name. */
export interface OcrLanguage {
  code: string;
  name: string;
  /** How people who read it write its name. */
  native: string;
  /** BCP 47 tag, so the native name is read out properly. */
  tag: string;
}

export const LANGUAGES: readonly OcrLanguage[] = [
  { code: 'eng', name: 'English', native: 'English', tag: 'en' },
  { code: 'spa', name: 'Spanish', native: 'Español', tag: 'es' },
  { code: 'fra', name: 'French', native: 'Français', tag: 'fr' },
  { code: 'deu', name: 'German', native: 'Deutsch', tag: 'de' },
  { code: 'ita', name: 'Italian', native: 'Italiano', tag: 'it' },
  { code: 'por', name: 'Portuguese', native: 'Português', tag: 'pt' },
  { code: 'nld', name: 'Dutch', native: 'Nederlands', tag: 'nl' },
  { code: 'pol', name: 'Polish', native: 'Polski', tag: 'pl' },
  { code: 'hin', name: 'Hindi', native: 'हिन्दी', tag: 'hi' },
];

/** More than this makes reading slow and less sure. */
export const MAX_LANGUAGES = 3;

/** The languages to start with: the browser's own when we know it, else English. */
export function firstLanguages(browser: readonly string[]): string[] {
  for (const tag of browser) {
    const base = tag.toLowerCase().split('-')[0];
    const match = LANGUAGES.find((l) => l.tag === base);
    if (match) return [match.code];
  }
  return ['eng'];
}

/** Turn one language on or off. One always stays on, and there is a most. */
export function toggleLanguage(picked: readonly string[], code: string): string[] {
  if (picked.includes(code)) {
    return picked.length > 1 ? picked.filter((c) => c !== code) : [...picked];
  }
  return picked.length < MAX_LANGUAGES ? [...picked, code] : [...picked];
}

export const languageName = (code: string) => LANGUAGES.find((l) => l.code === code)?.name ?? code;

/** A language's name in the visitor's own language ("inglés", "अंग्रेज़ी"), English when unknown. */
export function languageNameIn(code: string, locale: string): string {
  const lang = LANGUAGES.find((l) => l.code === code);
  if (!lang) return code;
  if (locale === 'en') return lang.name;
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(lang.tag) ?? lang.name;
  } catch {
    return lang.name;
  }
}

/** Several language names joined the way the visitor's language joins a list. */
export function languageList(codes: readonly string[], locale: string): string {
  const names = codes.map((c) => languageNameIn(c, locale));
  try {
    return new Intl.ListFormat(locale, { type: 'conjunction' }).format(names);
  } catch {
    return names.join(', ');
  }
}
