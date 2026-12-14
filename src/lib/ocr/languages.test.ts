import { afterEach, describe, expect, it, vi } from 'vitest';
import { isLangReady, LangPackError, loadLang } from './langData';
import { LANG_URLS } from './langFiles';
import {
  firstLanguages,
  languageList,
  languageNameIn,
  LANGUAGES,
  toggleLanguage,
} from './languages';
import { readingSize, turnRight } from './preparePhoto';

afterEach(() => vi.unstubAllGlobals());

describe('languages', () => {
  it('has a pack on this site for every language offered', () => {
    for (const l of LANGUAGES) {
      expect(LANG_URLS[l.code]).toBeTruthy();
      expect(LANG_URLS[l.code]).not.toMatch(/^https?:/);
    }
  });

  it("starts with the browser's language, else English", () => {
    expect(firstLanguages(['hi-IN', 'en'])).toEqual(['hin']);
    expect(firstLanguages(['ja', 'de-AT'])).toEqual(['deu']);
    expect(firstLanguages(['ja'])).toEqual(['eng']);
  });

  it('keeps one language on and stops at three', () => {
    expect(toggleLanguage(['eng'], 'eng')).toEqual(['eng']);
    expect(toggleLanguage(['eng'], 'fra')).toEqual(['eng', 'fra']);
    expect(toggleLanguage(['eng', 'fra'], 'eng')).toEqual(['fra']);
    expect(toggleLanguage(['eng', 'fra', 'spa'], 'hin')).toEqual(['eng', 'fra', 'spa']);
  });
});

describe('loadLang', () => {
  const answer = (bytes: number[], ok = true) => ({
    ok,
    status: ok ? 200 : 404,
    headers: new Headers(),
    body: null,
    arrayBuffer: async () => new Uint8Array(bytes).buffer,
  });

  it('fetches a pack once from this site', async () => {
    const fetch = vi.fn(async () => answer([1, 2, 3]));
    vi.stubGlobal('fetch', fetch);
    const [a, b] = await Promise.all([loadLang('ita'), loadLang('ita')]);
    expect([...a.data]).toEqual([1, 2, 3]);
    expect(b).toBe(a);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(LANG_URLS['ita']);
    expect(isLangReady('ita')).toBe(true);
  });

  it('forgets a failed download so the next try works', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(answer([], false))
        .mockResolvedValue(answer([7])),
    );
    await expect(loadLang('pol')).rejects.toBeInstanceOf(LangPackError);
    expect(isLangReady('pol')).toBe(false);
    expect([...(await loadLang('pol')).data]).toEqual([7]);
  });

  it('reports how much has arrived', async () => {
    const chunks = [new Uint8Array([1, 2]), new Uint8Array([3, 4])];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        headers: new Headers({ 'content-length': '4' }),
        body: {
          getReader: () => ({
            read: async () => {
              const value = chunks.shift();
              return { done: !value, value };
            },
          }),
        },
      })),
    );
    const shares: number[] = [];
    const pack = await loadLang('nld', (s) => shares.push(s));
    expect(shares).toEqual([0, 0.5, 1]);
    expect([...pack.data]).toEqual([1, 2, 3, 4]);
  });
});

describe('reading size', () => {
  it('brings big photos down and small screenshots up', () => {
    expect(readingSize(6000, 4000)).toEqual({ width: 3000, height: 2000 });
    expect(readingSize(400, 300)).toEqual({ width: 800, height: 600 });
    expect(readingSize(1200, 600)).toEqual({ width: 1600, height: 800 });
    expect(readingSize(2000, 1000)).toEqual({ width: 2000, height: 1000 });
  });

  it('turns in quarters and comes back round', () => {
    expect(turnRight(0)).toBe(1);
    expect(turnRight(3)).toBe(0);
  });
});

describe('language names', () => {
  it('names the languages in the language of the page', () => {
    expect(languageNameIn('spa', 'en')).toBe('Spanish');
    expect(languageNameIn('eng', 'es')).toBe('inglés');
    expect(languageList(['eng', 'spa'], 'en')).toBe('English and Spanish');
    expect(languageList(['eng', 'fra'], 'es')).toBe('inglés y francés');
    expect(languageList(['eng', 'hin'], 'hi')).toMatch(/ और /);
  });
});
