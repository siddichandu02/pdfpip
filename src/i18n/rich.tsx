/*
 * Sentences with a link or a bold word in the middle. Each language puts the
 * link in a different spot, so the sentence is translated whole with marks in
 * its slots, then cut at the marks and the elements are put in their place.
 */
import { Fragment, type ReactNode } from 'react';
import type { Values } from './translate';

const MARK = /\uE000(\d+)\uE001/;

/**
 * `say` gets marks for every slot in `parts` and returns the translated
 * sentence; the result is that sentence with each mark swapped for its element.
 */
export function rich(
  say: (values: Values) => string,
  parts: Readonly<Record<string, ReactNode>>,
): ReactNode[] {
  const names = Object.keys(parts);
  const marks = Object.fromEntries(names.map((n, i) => [n, `\uE000${i}\uE001`]));
  const pieces = say(marks).split(MARK);
  return pieces.map((piece, i) =>
    i % 2 === 0 ? piece : <Fragment key={i}>{parts[names[Number(piece)] ?? '']}</Fragment>,
  );
}
