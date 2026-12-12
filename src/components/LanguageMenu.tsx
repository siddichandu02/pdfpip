import { AnimatePresence, motion, useReducedMotion, type Transition } from 'framer-motion';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { LOCALES, useI18n, type Locale } from '../i18n';
import { playSound } from '../lib/sound';

const spring: Transition = { type: 'spring', stiffness: 420, damping: 30 };

/** Short tag shown beside the globe on wider screens. */
const TAG: Record<Locale, string> = { en: 'EN', es: 'ES', hi: 'हि' };

/**
 * Globe in the header that opens a short list of languages, each written in
 * its own script. Arrow keys move through the list, Escape closes it and
 * puts focus back on the globe.
 */
export function LanguageMenu({ className = '' }: { className?: string }) {
  const { locale, setLocale, switching, t } = useI18n();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const current = LOCALES.find((l) => l.code === locale) ?? LOCALES[0];

  // Opening puts focus on the language in use.
  useEffect(() => {
    if (!open) return;
    const index = LOCALES.findIndex((l) => l.code === locale);
    items.current[Math.max(0, index)]?.focus();
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
    // Focus only when it opens, not when the language changes under it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };

  const choose = (code: Locale) => {
    if (code !== locale) {
      setLocale(code);
      playSound('tick');
    }
    close(true);
  };

  const onMenuKey = (e: KeyboardEvent) => {
    const list = items.current.filter((el): el is HTMLButtonElement => !!el);
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const last = list.length - 1;
    const next =
      e.key === 'ArrowDown'
        ? at >= last
          ? 0
          : at + 1
        : e.key === 'ArrowUp'
          ? at <= 0
            ? last
            : at - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null;
    if (next !== null) {
      e.preventDefault();
      list[next]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'Tab') {
      close(false);
    }
  };

  return (
    <div ref={wrap} className={`relative ${className}`}>
      <motion.button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={t('language.button', { name: current.name })}
        title={t('language.button', { name: current.name })}
        aria-busy={switching || undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        whileTap={reduced ? undefined : { scale: 0.9 }}
        transition={spring}
        className="group flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full text-muted transition-colors hover:text-fg aria-expanded:text-fg lg:px-2.5"
      >
        <motion.svg
          viewBox="0 0 24 24"
          className="size-5"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          animate={reduced ? undefined : { rotate: open ? -24 : 0 }}
          transition={spring}
        >
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.8 9h16.4M3.8 15h16.4" />
          <path d="M12 3.5c-2.6 2.4-3.6 5.3-3.6 8.5s1 6.1 3.6 8.5c2.6-2.4 3.6-5.3 3.6-8.5s-1-6.1-3.6-8.5Z" />
        </motion.svg>
        <span
          aria-hidden="true"
          className="hidden min-w-5 text-xs font-bold tracking-wide text-current tabular-nums lg:inline"
        >
          {TAG[locale]}
        </span>
      </motion.button>

      <AnimatePresence>
        {open ? (
          <motion.div
            key="menu"
            id={menuId}
            role="menu"
            aria-label={t('language.menu')}
            onKeyDown={onMenuKey}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={reduced ? { duration: 0.12 } : spring}
            style={{ transformOrigin: 'top right' }}
            className="absolute top-full right-0 z-40 mt-2 w-60 rounded-card border border-line bg-canvas-raised/95 p-1.5 shadow-lifted backdrop-blur-xl"
          >
            {LOCALES.map((l, i) => {
              const active = l.code === locale;
              return (
                <button
                  key={l.code}
                  ref={(el) => {
                    items.current[i] = el;
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  lang={l.code}
                  tabIndex={-1}
                  onClick={() => choose(l.code)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-surface-strong focus-visible:bg-surface-strong ${active ? 'text-fg' : 'text-muted hover:text-fg'}`}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-display text-[1.05rem] leading-tight font-bold">
                      {l.name}
                    </span>
                    {l.name !== l.english ? (
                      <span lang="en" className="text-xs text-muted">
                        {l.english}
                      </span>
                    ) : null}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`grid size-6 shrink-0 place-items-center rounded-full transition-colors ${active ? 'bg-violet-fill text-on-violet' : 'border border-line'}`}
                  >
                    {active ? (
                      <svg viewBox="0 0 16 16" className="size-3.5">
                        <path
                          d="m3.5 8.5 3 3 6-7"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </span>
                </button>
              );
            })}
            {locale !== 'en' ? (
              <p className="mx-3 mt-1.5 mb-1 border-t border-dashed border-line-strong pt-2.5 text-xs leading-relaxed text-muted">
                {t('language.note')}
              </p>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
