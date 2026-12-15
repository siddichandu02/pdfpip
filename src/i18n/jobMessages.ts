/*
 * Workers and job hooks fail with plain English sentences (they run outside
 * React and know nothing of the chosen language). The `jobs` messages hold
 * those sentences word for word, so the error card can find the key for a
 * message and show it in the visitor's language. Anything not listed, such as
 * a message naming a file, is shown as it came.
 */
import type { Key } from './context';
import { en } from './messages/en';

const BY_TEXT = new Map<string, Key>(
  Object.entries(en.jobs).map(([name, text]) => [text, `jobs.${name}` as Key]),
);

/** The key for a job's failure message, if it is one we translate. */
export function jobMessageKey(message: string): Key | undefined {
  return BY_TEXT.get(message);
}
