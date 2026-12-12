/**
 * The language context and the `useI18n` hook. Components read `t` for plain
 * sentences and `tn` for sentences that change with a count.
 */
import { createContext, useContext } from 'react';
import type { Locale } from './locales';
import { en, type Messages } from './messages/en';
import {
  fill,
  isPlural,
  lookup,
  pickPlural,
  type MessageTree,
  type PluralKey,
  type TextKey,
  type Translation,
  type Values,
} from './translate';

export type Key = TextKey<Messages>;
export type CountKey = PluralKey<Messages>;

export interface I18n {
  locale: Locale;
  /** True while another language's wording is on its way. */
  switching: boolean;
  setLocale: (locale: Locale) => void;
  t: (key: Key, values?: Values) => string;
  tn: (key: CountKey, count: number, values?: Values) => string;
}

/**
 * Builds `t` and `tn` over one language's wording. A key the language lacks
 * falls back to English, so a half-done translation never shows a blank.
 */
export function makeTranslator(locale: Locale, messages: Translation<Messages>) {
  const tree = messages as unknown as MessageTree;
  const base = en as unknown as MessageTree;
  const t = (key: Key, values?: Values) => {
    const leaf = lookup(tree, key) ?? lookup(base, key);
    const text = typeof leaf === 'string' ? leaf : isPlural(leaf) ? leaf.other : key;
    return fill(text, values, locale);
  };
  const tn = (key: CountKey, count: number, values?: Values) => {
    const leaf = lookup(tree, key) ?? lookup(base, key);
    const text = isPlural(leaf) ? pickPlural(leaf, count, locale) : (leaf ?? key);
    return fill(text, { count, ...values }, locale);
  };
  return { t, tn };
}

const english = makeTranslator('en', en);

export const I18nContext = createContext<I18n>({
  locale: 'en',
  switching: false,
  setLocale: () => undefined,
  ...english,
});

export const useI18n = () => useContext(I18nContext);
