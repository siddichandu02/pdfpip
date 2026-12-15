import { AnimatePresence, motion } from 'framer-motion';
import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { faqIn, searchFaq, type FaqEntry } from '../components/info/faq';
import { InfoPage } from '../components/info/InfoPage';
import { REPO_URL } from '../components/layout/Header';
import { Pip } from '../components/pip/Pip';
import { useDocumentTitle } from '../useDocumentTitle';
import { useI18n } from '../i18n';
import { rich } from '../i18n/rich';
import { useStillMotion } from '../useStillMotion';

const linkClass =
  'font-semibold text-fg underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-fg';

function Question({
  entry,
  open,
  onToggle,
}: {
  entry: FaqEntry;
  open: boolean;
  onToggle: () => void;
}) {
  const still = useStillMotion();
  const panelId = useId();
  return (
    <li className="border-b border-line last:border-b-0">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="group flex w-full items-center justify-between gap-4 rounded-lg py-4 text-left font-display text-lg leading-snug font-semibold tracking-tight transition-colors hover:text-violet-ink sm:text-xl"
        >
          {entry.q}
          <motion.span
            aria-hidden="true"
            animate={{ rotate: open ? 45 : 0 }}
            transition={still ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 20 }}
            className={`grid size-8 shrink-0 place-items-center rounded-full border transition-colors ${
              open
                ? 'border-violet bg-violet-fill text-on-violet'
                : 'border-line-strong group-hover:border-violet'
            }`}
          >
            <svg viewBox="0 0 16 16" className="size-3.5">
              <path
                d="M8 3v10M3 8h10"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </motion.span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id={panelId}
            role="region"
            aria-label={entry.q}
            initial={still ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={still ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="overflow-hidden"
          >
            <div className="max-w-2xl space-y-3 pr-12 pb-5 leading-relaxed text-muted">
              {entry.a.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}

export default function Faq() {
  const { t, tn } = useI18n();
  useDocumentTitle(t('pages.faq'));
  const faq = useMemo(() => faqIn(t), [t]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(['uploaded']));
  const topics = searchFaq(faq, query);
  const searching = query.trim() !== '';
  const found = topics.reduce((n, topic) => n + topic.entries.length, 0);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <InfoPage
      title={t('faqPage.title')}
      lede={<p>{t('faqPage.lede')}</p>}
      aside={<Pip accessory="magnifier" watch className="h-36" />}
    >
      <div className="mt-12 grid gap-10 sm:mt-16 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <label htmlFor="faq-search" className="text-sm font-semibold">
            {t('faqPage.search')}
          </label>
          <div className="relative mt-2">
            <svg
              viewBox="0 0 20 20"
              className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            >
              <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <path
                d="m13.5 13.5 3 3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <input
              id="faq-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('faqPage.placeholder')}
              className="h-11 w-full rounded-control border border-line-strong bg-surface pr-3 pl-10 shadow-soft backdrop-blur-xl placeholder:text-muted/70 focus:border-violet focus:outline-none"
            />
          </div>
          <p className="mt-2 text-sm text-muted" aria-live="polite">
            {searching ? (found === 0 ? t('faqPage.noMatch') : tn('faqPage.matches', found)) : null}
          </p>
          <nav aria-label={t('faqPage.topicsNav')} className="mt-6 hidden lg:block">
            <ul className="space-y-1 border-l border-line">
              {faq.map((topic) => (
                <li key={topic.id}>
                  <a
                    href={`#faq-${topic.id}`}
                    onClick={(e) => {
                      // Hash links belong to the router, so scroll by hand.
                      e.preventDefault();
                      document
                        .getElementById(`faq-${topic.id}`)
                        ?.scrollIntoView({ block: 'start' });
                    }}
                    className="-ml-px block border-l-2 border-transparent py-1 pl-4 text-sm text-muted transition-colors hover:border-violet hover:text-fg"
                  >
                    {topic.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div>
          {topics.map((topic) => (
            <section
              key={topic.id}
              id={`faq-${topic.id}`}
              aria-labelledby={`faq-${topic.id}-heading`}
              className="scroll-mt-24 not-first:mt-12"
            >
              <h2 id={`faq-${topic.id}-heading`} className="text-sm font-bold text-violet-ink">
                {topic.title}
              </h2>
              <ul className="mt-2 border-t border-line">
                {topic.entries.map((e) => (
                  <Question
                    key={e.id}
                    entry={e}
                    open={searching || open.has(e.id)}
                    onToggle={() => toggle(e.id)}
                  />
                ))}
              </ul>
            </section>
          ))}
          {searching && found === 0 ? (
            <div className="flex flex-col items-start gap-4 rounded-[22px] border border-dashed border-line-strong p-6">
              <Pip pose="puzzled" className="h-20" />
              <p className="leading-relaxed text-muted">
                {rich((v) => t('faqPage.nothing', v), {
                  query: query.trim(),
                  showAll: (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="font-semibold text-fg underline decoration-violet/60 decoration-2 underline-offset-4"
                    >
                      {t('faqPage.showAll')}
                    </button>
                  ),
                })}
              </p>
            </div>
          ) : null}
          <p className="mt-12 text-sm leading-relaxed text-muted">
            {rich((v) => t('faqPage.still', v), {
              privacy: (
                <Link to="/privacy" className={linkClass}>
                  {t('faqPage.stillPrivacy')}
                </Link>
              ),
              github: (
                <a
                  href={`${REPO_URL}/issues`}
                  target="_blank"
                  rel="noreferrer"
                  className={linkClass}
                >
                  {t('faqPage.stillGithub')}
                </a>
              ),
            })}
          </p>
        </div>
      </div>
    </InfoPage>
  );
}
