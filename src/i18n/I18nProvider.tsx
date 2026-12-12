import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { I18nContext, makeTranslator, type I18n } from './context';
import { loadMessages, loadedMessages } from './load';
import { DEFAULT_LOCALE, saveLocale, type Locale } from './locales';
import { en } from './messages/en';

interface I18nProviderProps {
  /** The language to start in. Its wording should already be loaded (see `loadMessages`). */
  initial?: Locale;
  children: ReactNode;
}

/**
 * Holds the current language. Switching keeps showing the old wording until
 * the new one has arrived, so the page never flashes keys or blanks, and
 * tells the page (`<html lang>`) so screen readers and fonts follow.
 */
export function I18nProvider({ initial = DEFAULT_LOCALE, children }: I18nProviderProps) {
  const [state, setState] = useState(() => {
    const messages = loadedMessages(initial);
    return messages ? { locale: initial, messages } : { locale: DEFAULT_LOCALE, messages: en };
  });
  const [switching, setSwitching] = useState(false);
  const wanted = useRef<Locale>(initial);

  const setLocale = useCallback((locale: Locale) => {
    wanted.current = locale;
    saveLocale(locale);
    const ready = loadedMessages(locale);
    if (ready) {
      setState({ locale, messages: ready });
      return;
    }
    setSwitching(true);
    loadMessages(locale)
      .then((messages) => {
        // A later pick beats this one if it arrives first.
        if (wanted.current === locale) setState({ locale, messages });
      })
      .catch(() => {
        // Offline before the chunk was saved: stay in the current language.
      })
      .finally(() => {
        if (wanted.current === locale) setSwitching(false);
      });
  }, []);

  // Started in a language whose wording was not loaded yet: fetch it now.
  useEffect(() => {
    if (wanted.current === state.locale) return;
    const locale = wanted.current;
    void loadMessages(locale).then(
      (messages) => {
        if (wanted.current === locale) setState({ locale, messages });
      },
      () => undefined,
    );
    // Only on the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.documentElement.lang = state.locale;
  }, [state.locale]);

  const value = useMemo<I18n>(
    () => ({
      locale: state.locale,
      switching,
      setLocale,
      ...makeTranslator(state.locale, state.messages),
    }),
    [state, switching, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
