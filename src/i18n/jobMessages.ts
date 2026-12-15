/*
 * Workers and job hooks fail with plain English sentences (they run outside
 * React and know nothing of the chosen language). The `jobs` messages hold
 * those sentences word for word, so the error card can find the key for a
 * message and show it in the visitor's language. Sentences that name a file
 * are written with {slots}; a message made of several known sentences (such
 * as "a.jpg could not be resized." plus the reason) is matched one sentence
 * at a time. Anything else is shown as it came.
 */
import { LANGUAGES, languageNameIn } from '../lib/ocr/languages';
import type { Key } from './context';
import { en } from './messages/en';
import type { Values } from './translate';

export interface JobPart {
  key: Key;
  values?: Record<string, string>;
}

const PLAIN = new Map<string, Key>();
const PATTERNS: { key: Key; re: RegExp; slots: string[] }[] = [];

for (const [name, text] of Object.entries(en.jobs)) {
  const key = `jobs.${name}` as Key;
  const slots = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '');
  if (slots.length === 0) {
    PLAIN.set(text, key);
    continue;
  }
  const source = text
    .split(/\{\w+\}/)
    .map((piece) => piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('(.+?)');
  PATTERNS.push({ key, re: new RegExp(`^${source}$`), slots });
}

function matchOne(sentence: string): JobPart | undefined {
  const plain = PLAIN.get(sentence);
  if (plain) return { key: plain };
  for (const { key, re, slots } of PATTERNS) {
    const m = re.exec(sentence);
    if (m) return { key, values: Object.fromEntries(slots.map((s, i) => [s, m[i + 1] ?? ''])) };
  }
  return undefined;
}

/** The known sentences a job's failure message is made of, or undefined. */
export function jobParts(message: string): JobPart[] | undefined {
  const whole = matchOne(message);
  if (whole) return [whole];
  for (let at = message.indexOf('. '); at !== -1; at = message.indexOf('. ', at + 1)) {
    const head = matchOne(message.slice(0, at + 1));
    if (!head) continue;
    const rest = jobParts(message.slice(at + 2));
    if (rest) return [head, ...rest];
  }
  return undefined;
}

/** The key for a job's failure message, if it is one whole sentence set we translate. */
export function jobMessageKey(message: string): Key | undefined {
  const parts = jobParts(message);
  return parts?.length === 1 ? parts[0]?.key : undefined;
}

/** Slot values as the visitor should read them (a language pack names its language). */
function localValues(values: Record<string, string> | undefined, locale: string): Values {
  if (!values?.language) return values ?? {};
  const lang = LANGUAGES.find((l) => l.name === values.language);
  return { ...values, language: lang ? languageNameIn(lang.code, locale) : values.language };
}

/** A job's failure message in the visitor's language, or as it came when unknown. */
export function jobText(
  message: string,
  t: (key: Key, values?: Values) => string,
  locale: string,
): string {
  const parts = jobParts(message);
  if (!parts) return message;
  return parts.map((p) => t(p.key, localValues(p.values, locale))).join(' ');
}
