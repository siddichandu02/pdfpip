import { motion } from 'framer-motion';
import { useEffect, useId, useState, type CSSProperties } from 'react';
import { loadLang } from '../../lib/ocr/langData';
import { languageName, LANGUAGES, MAX_LANGUAGES, toggleLanguage } from '../../lib/ocr/languages';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from '../ui/accent';

type PackState = number | 'ready' | 'failed';

/**
 * Gets each picked pack while the visitor looks at their photos (so reading
 * also works with the connection off) and follows how far along it is.
 */
function usePackStates(langs: readonly string[]): Record<string, PackState> {
  const [states, setStates] = useState<Record<string, PackState>>({});
  useEffect(() => {
    let live = true;
    const set = (code: string, state: PackState) => {
      if (live) setStates((s) => ({ ...s, [code]: state }));
    };
    for (const code of langs) {
      loadLang(code, (share) => set(code, share)).then(
        () => set(code, 'ready'),
        () => set(code, 'failed'),
      );
    }
    return () => {
      live = false;
    };
  }, [langs]);
  return states;
}

/** Chips for the languages in the photos, each written the way its readers write it. */
export function LanguagePicker({
  langs,
  accent,
  onChange,
}: {
  langs: readonly string[];
  accent: Accent;
  onChange: (langs: string[]) => void;
}) {
  const still = useStillMotion();
  const hint = useId();
  const states = usePackStates(langs);
  const full = langs.length >= MAX_LANGUAGES;
  const failed = langs.filter((c) => states[c] === 'failed');
  const loading = langs.filter((c) => states[c] !== 'failed' && states[c] !== 'ready');
  const list = (codes: string[]) => codes.map(languageName).join(' and ');
  return (
    <fieldset
      aria-describedby={hint}
      className="min-w-0"
      style={{ '--pick': `var(--${accent})` } as CSSProperties}
    >
      <legend className="font-display text-lg font-bold tracking-tight">
        What language is the writing in?
      </legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {LANGUAGES.map((l) => {
          const on = langs.includes(l.code);
          const off = !on && full;
          const state = states[l.code];
          const share = state === 'ready' ? 1 : typeof state === 'number' ? state : 0;
          return (
            <label
              key={l.code}
              className={`relative overflow-hidden rounded-full border px-4 py-2 text-sm font-semibold transition-[color,border-color,scale] duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--pick)] pointer-coarse:py-3 ${
                on
                  ? 'cursor-pointer border-[var(--pick)] text-fg'
                  : off
                    ? 'cursor-not-allowed border-line text-muted opacity-50'
                    : 'cursor-pointer border-line text-muted hover:border-line-strong hover:text-fg active:scale-95 motion-reduce:active:scale-100'
              }`}
            >
              {/* The chip fills up as its pack arrives. */}
              {on ? (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 origin-left bg-[var(--pick)] opacity-20"
                  initial={false}
                  animate={{ scaleX: share }}
                  transition={
                    still ? { duration: 0 } : { type: 'spring', stiffness: 160, damping: 26 }
                  }
                />
              ) : null}
              <input
                type="checkbox"
                className="sr-only"
                checked={on}
                disabled={off}
                aria-label={l.name === l.native ? l.name : `${l.name}, ${l.native}`}
                onChange={() => onChange(toggleLanguage(langs, l.code))}
              />
              <span lang={l.tag} className="relative">
                {l.native}
              </span>
            </label>
          );
        })}
      </div>
      <p id={hint} className="mt-3 text-sm text-muted" aria-live="polite">
        {failed.length
          ? `${list(failed)} could not be downloaded. Check your connection; pressing Read tries again.`
          : loading.length
            ? `Getting ${list(loading)} ready. It downloads to this device once.`
            : full
              ? 'Three is the most it can look for at once.'
              : 'Mixed writing? Pick up to three. Fewer is faster and more accurate.'}
      </p>
    </fieldset>
  );
}
