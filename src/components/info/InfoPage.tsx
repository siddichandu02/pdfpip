import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../../i18n';
import { INFO_PAGES } from './pages';

/** Shared frame for the privacy, questions and about pages. */
export function InfoPage({
  title,
  lede,
  aside,
  children,
}: {
  title: string;
  lede: ReactNode;
  /** Sits beside the heading on wide screens (Pip, usually). */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-8 sm:px-8 sm:pt-14">
      <nav aria-label={t('pages.siteNav')} className="mb-8 sm:mb-10">
        <ul className="flex flex-wrap gap-2">
          {INFO_PAGES.map((p) => {
            const here = p.path === pathname;
            return (
              <li key={p.path}>
                <Link
                  to={p.path}
                  aria-current={here ? 'page' : undefined}
                  className={`inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold transition-colors ${
                    here
                      ? 'bg-fg text-canvas'
                      : 'border border-line-strong text-muted hover:border-fg/40 hover:text-fg'
                  }`}
                >
                  {t(p.key)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <header className="flex items-end justify-between gap-6">
        <div className="max-w-3xl">
          <h1 className="font-display text-[clamp(2.2rem,6vw,4.4rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-balance">
            {title}
          </h1>
          <div className="mt-5 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">{lede}</div>
        </div>
        {aside ? <div className="hidden shrink-0 sm:block">{aside}</div> : null}
      </header>
      {children}
    </div>
  );
}

/** A section with a display heading, used on every info page. */
export function InfoSection({
  id,
  title,
  intro,
  children,
  className = '',
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={`mt-16 sm:mt-24 ${className}`}>
      <h2 id={id} className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        {title}
      </h2>
      {intro ? <p className="mt-3 max-w-2xl leading-relaxed text-muted">{intro}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}
