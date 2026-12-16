import { motion } from 'framer-motion';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeShelf, SHELF_ID } from '../components/badges/BadgeShelf';
import { InfoPage, InfoSection } from '../components/info/InfoPage';
import { REPO_URL } from '../components/layout/Header';
import { Pip } from '../components/pip/Pip';
import { accessoryFor } from '../components/pip/accessories';
import { ToolIcon } from '../components/tools/ToolIcon';
import { accentDot } from '../components/ui/accent';
import { TOOLS, toolPath } from '../tools';
import { useDocumentTitle } from '../useDocumentTitle';
import { useI18n } from '../i18n';
import { rich } from '../i18n/rich';
import { useLocalTools } from '../i18n/tools';
import { useStillMotion } from '../useStillMotion';

/** The open source work PDFPip stands on, with each project's license. */
const CREDITS = [
  { name: 'pdf-lib', does: 'pdfLib', license: 'MIT' },
  { name: 'PDF.js', does: 'pdfjs', license: 'Apache 2.0' },
  { name: 'heic2any', does: 'heic', license: 'MIT' },
  { name: 'exifr', does: 'exifr', license: 'MIT' },
  { name: 'JSZip', does: 'zip', license: 'MIT' },
  { name: 'three.js', does: 'three', license: 'MIT' },
  { name: 'React, React Router, Framer Motion', does: 'react', license: 'MIT' },
  {
    name: 'Bricolage Grotesque, Plus Jakarta Sans, Caveat, Great Vibes',
    does: 'fonts',
    license: 'OFL',
  },
] as const;

const linkClass =
  'font-semibold text-fg underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-fg';

function MeetPip() {
  const still = useStillMotion();
  const { t: say } = useI18n();
  const tools = useLocalTools();
  const [picked, setPicked] = useState(TOOLS[0]?.id ?? 'merge');
  const tool = tools.find((t) => t.id === picked) ?? tools[0];

  return (
    <div className="grid items-center gap-8 rounded-[24px] border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-8 md:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="flex flex-col items-center">
        <motion.div
          key={picked}
          initial={still ? false : { y: 10, scale: 0.94 }}
          animate={{ y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 16 }}
        >
          <Pip
            accent={tool?.accent}
            accessory={accessoryFor(picked)}
            watch
            title={say('aboutPage.pipReady', { tool: tool?.name ?? '' })}
            className="h-44"
          />
        </motion.div>
        <p className="mt-3 text-center text-sm text-muted" aria-live="polite">
          {rich((v) => say('aboutPage.readyFor', v), {
            tool: <span className="font-semibold text-fg">{tool?.name}</span>,
          })}
        </p>
      </div>
      <div>
        <p className="max-w-xl leading-relaxed text-muted">{say('aboutPage.pipStory')}</p>
        <div
          role="radiogroup"
          aria-label={say('aboutPage.pickTool')}
          className="mt-5 flex flex-wrap gap-2"
        >
          {tools.map((t) => {
            const on = t.id === picked;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => setPicked(t.id)}
                onKeyDown={(e) => {
                  const step =
                    e.key === 'ArrowRight' || e.key === 'ArrowDown'
                      ? 1
                      : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
                        ? -1
                        : 0;
                  if (!step) return;
                  e.preventDefault();
                  const i = TOOLS.findIndex((x) => x.id === t.id);
                  const next = TOOLS[(i + step + TOOLS.length) % TOOLS.length];
                  if (!next) return;
                  setPicked(next.id);
                  const group = e.currentTarget.parentElement;
                  group?.querySelector<HTMLElement>(`[data-tool="${next.id}"]`)?.focus();
                }}
                data-tool={t.id}
                className={`inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-[transform,background-color,border-color] duration-200 active:scale-95 ${
                  on
                    ? 'border-fg bg-fg text-canvas'
                    : 'border-line-strong hover:-translate-y-0.5 hover:border-fg/40'
                }`}
              >
                <span aria-hidden="true" className={`size-2 rounded-full ${accentDot[t.accent]}`} />
                {t.name}
              </button>
            );
          })}
        </div>
        {tool ? (
          <Link
            to={toolPath(tool.id)}
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-fg"
          >
            <ToolIcon id={tool.id} className="size-4" />
            {say('aboutPage.open', { tool: tool.name })}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

export default function About() {
  const { t } = useI18n();
  useDocumentTitle(t('pages.about'));

  return (
    <InfoPage
      title={t('aboutPage.title')}
      lede={<p>{t('aboutPage.lede')}</p>}
      aside={<Pip pose="wave" watch className="h-36" />}
    >
      <InfoSection id="pip-heading" title={t('aboutPage.pipTitle')}>
        <MeetPip />
      </InfoSection>

      <div id={SHELF_ID}>
        <InfoSection id="badges-heading" title={t('badges.title')} intro={t('badges.intro')}>
          <BadgeShelf />
        </InfoSection>
      </div>

      <InfoSection
        id="made-heading"
        title={t('aboutPage.madeTitle')}
        intro={t('aboutPage.madeIntro')}
      >
        <div className="flex flex-wrap gap-3">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center rounded-control bg-violet-fill px-5 font-semibold text-on-violet shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-glow-violet active:translate-y-0 active:scale-95"
          >
            {t('aboutPage.source')}
          </a>
          <a
            href={`${REPO_URL}/issues`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center rounded-control border border-line-strong px-5 font-semibold transition-[transform,background-color] duration-200 hover:bg-fg/5 active:scale-95"
          >
            {t('aboutPage.suggest')}
          </a>
        </div>
      </InfoSection>

      <InfoSection
        id="credits-heading"
        title={t('aboutPage.creditsTitle')}
        intro={t('aboutPage.creditsIntro')}
      >
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {CREDITS.map((c) => (
            <li
              key={c.name}
              className="flex items-baseline justify-between gap-4 border-t border-line py-3"
            >
              <div className="min-w-0">
                <p className="font-semibold">{c.name}</p>
                <p className="text-sm text-muted">{t(`aboutPage.credits.${c.does}`)}</p>
              </div>
              <p className="shrink-0 text-xs font-semibold text-muted">
                <span className="sr-only">{t('aboutPage.license')} </span>
                {c.license}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-muted">
          {rich((v) => t('aboutPage.own', v), {
            license: (
              <a
                href={`${REPO_URL}/blob/main/LICENSE`}
                target="_blank"
                rel="noreferrer"
                className={linkClass}
              >
                {t('aboutPage.mit')}
              </a>
            ),
            version: __APP_VERSION__,
            news: (
              <a
                href={`${REPO_URL}/blob/main/CHANGELOG.md`}
                target="_blank"
                rel="noreferrer"
                className={linkClass}
              >
                {t('aboutPage.news')}
              </a>
            ),
          })}
        </p>
      </InfoSection>
    </InfoPage>
  );
}
