/**
 * Plain lookup for message trees: dotted keys ("home.title"), {name} slots
 * filled from values, and plural forms picked with Intl.PluralRules. Kept free
 * of React so workers and tests can use it too.
 */

/** One sentence in its plural forms. `other` is always there. */
export interface Plural {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}

export interface MessageTree {
  readonly [key: string]: string | Plural | MessageTree;
}

/** The same shape as `T`, with any wording in its leaves. */
export type Translation<T> = {
  readonly [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends { other: string }
      ? Plural
      : Translation<T[K]>;
};

type Join<A extends string, B extends string> = `${A}.${B}`;

/** Dotted keys of every plain sentence in `T`. */
export type TextKey<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends { other: string }
      ? never
      : Join<K, TextKey<T[K]>>;
}[keyof T & string];

/** Dotted keys of every sentence with plural forms in `T`. */
export type PluralKey<T> = {
  [K in keyof T & string]: T[K] extends string
    ? never
    : T[K] extends { other: string }
      ? K
      : Join<K, PluralKey<T[K]>>;
}[keyof T & string];

export type Values = Readonly<Record<string, string | number>>;

export const isPlural = (v: unknown): v is Plural =>
  typeof v === 'object' && v !== null && typeof (v as Plural).other === 'string';

/** The leaf at a dotted key, or undefined when the tree has none. */
export function lookup(tree: MessageTree, key: string): string | Plural | undefined {
  let node: string | Plural | MessageTree | undefined = tree;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null || isPlural(node)) return undefined;
    node = (node as MessageTree)[part];
  }
  return typeof node === 'string' || isPlural(node) ? node : undefined;
}

/** Fills {name} slots. A slot with no value stays as written, so it shows up in review. */
export function fill(text: string, values?: Values, locale?: string): string {
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (slot, name: string) => {
    const v = values[name];
    if (v === undefined) return slot;
    return typeof v === 'number' ? v.toLocaleString(locale) : v;
  });
}

const rules = new Map<string, Intl.PluralRules>();

/** The plural form for `count` in `locale`, falling back to `other`. */
export function pickPlural(forms: Plural, count: number, locale: string): string {
  let r = rules.get(locale);
  if (!r) {
    r = new Intl.PluralRules(locale);
    rules.set(locale, r);
  }
  if (count === 0 && forms.zero !== undefined) return forms.zero;
  const form = r.select(count) as keyof Plural;
  return forms[form] ?? forms.other;
}

/** Every dotted key in a tree with the slots each sentence uses, for checks. */
export function slotsByKey(tree: MessageTree, prefix = ''): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string' || isPlural(v)) {
      const text = typeof v === 'string' ? v : Object.values(v).join(' ');
      const slots = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '');
      out.set(key, [...new Set(slots)].sort());
    } else {
      for (const [inner, slots] of slotsByKey(v, key)) out.set(inner, slots);
    }
  }
  return out;
}
