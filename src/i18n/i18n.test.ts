import { describe, expect, it } from 'vitest';
import { makeTranslator } from './context';
import { LOCALES, initialLocale, matchLocale, saveLocale, savedLocale } from './locales';
import { en } from './messages/en';
import { es } from './messages/es';
import { hi } from './messages/hi';
import { fill, lookup, pickPlural, slotsByKey, type MessageTree } from './translate';

const memory = (): Storage => {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
};

describe('picking a language', () => {
  it('matches the first supported browser language', () => {
    expect(matchLocale(['fr-FR', 'es-MX', 'en'])).toBe('es');
    expect(matchLocale(['hi_IN'])).toBe('hi');
    expect(matchLocale(['fr', 'de'])).toBeUndefined();
  });

  it('prefers a saved choice, then the browser, then English', () => {
    const store = memory();
    expect(initialLocale(store, ['de'])).toBe('en');
    expect(initialLocale(store, ['hi-IN', 'en'])).toBe('hi');
    saveLocale('es', store);
    expect(savedLocale(store)).toBe('es');
    expect(initialLocale(store, ['hi-IN'])).toBe('es');
  });

  it('ignores a saved value it does not know', () => {
    const store = memory();
    store.setItem('pdfpip:language', 'klingon');
    expect(initialLocale(store, ['en-GB'])).toBe('en');
  });

  it('copes with blocked storage', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(savedLocale(blocked)).toBeNull();
    expect(() => saveLocale('hi', blocked)).not.toThrow();
  });

  it('lists every language in its own script', () => {
    expect(LOCALES.map((l) => l.name)).toEqual(['English', 'Español', 'हिन्दी']);
  });
});

describe('translate helpers', () => {
  it('looks up dotted keys and nothing else', () => {
    const tree = en as unknown as MessageTree;
    expect(lookup(tree, 'home.allTools')).toBe('All tools');
    expect(lookup(tree, 'home')).toBeUndefined();
    expect(lookup(tree, 'home.allTools.more')).toBeUndefined();
    expect(lookup(tree, 'nope.nothing')).toBeUndefined();
  });

  it('fills slots and leaves unknown ones visible', () => {
    expect(fill('Showing {shown} of {total}', { shown: 3, total: 26 })).toBe('Showing 3 of 26');
    expect(fill('Hi {who}', {})).toBe('Hi {who}');
    expect(fill('{n}', { n: 1200 }, 'hi')).toBe((1200).toLocaleString('hi'));
  });

  it('picks plural forms per language', () => {
    const forms = { one: 'one', other: 'other' };
    expect(pickPlural(forms, 1, 'en')).toBe('one');
    expect(pickPlural(forms, 2, 'en')).toBe('other');
    expect(pickPlural(forms, 0, 'en')).toBe('other');
    expect(pickPlural({ ...forms, zero: 'none' }, 0, 'en')).toBe('none');
    // Hindi treats 0 like 1.
    expect(pickPlural(forms, 0, 'hi')).toBe('one');
  });

  it('translates with English as the fallback', () => {
    const half = { ...es, home: { ...es.home, allTools: undefined } } as unknown as typeof es;
    const { t, tn } = makeTranslator('es', half);
    expect(t('home.allTools')).toBe('All tools');
    expect(t('home.showCheck')).toBe('¿Cómo lo compruebo?');
    expect(tn('browser.count', 1)).toBe('1 herramienta');
    expect(tn('browser.count', 26)).toBe('26 herramientas');
    expect(t('browser.showing', { shown: 2, total: 26 })).toBe('Mostrando 2 de 26 herramientas');
  });
});

describe.each([
  ['es', es],
  ['hi', hi],
] as const)('%s wording', (_, messages) => {
  const source = slotsByKey(en as unknown as MessageTree);
  const target = slotsByKey(messages as unknown as MessageTree);

  it('has every English key and no extra ones', () => {
    expect([...target.keys()].sort()).toEqual([...source.keys()].sort());
  });

  it('uses the same slots as English', () => {
    for (const [key, slots] of source) expect([key, target.get(key)]).toEqual([key, slots]);
  });

  it('has no empty sentences and no leftover English', () => {
    // Slots and the word PDF stay as they are, so a sentence made only of
    // those (like "PDF {n}" or "{pages}, {size}.") may match English.
    const hasWords = (text: string) => /[a-z]/i.test(text.replace(/\{\w+\}|\bPDF\b/g, ''));
    for (const key of target.keys()) {
      const text = lookup(messages as unknown as MessageTree, key);
      const flat = typeof text === 'string' ? text : Object.values(text ?? {}).join(' ');
      expect(flat.trim(), key).not.toBe('');
      const original = lookup(en as unknown as MessageTree, key);
      if (typeof original === 'string' && hasWords(original) && !original.startsWith('PDFPip'))
        expect(text, key).not.toBe(original);
    }
  });
});
