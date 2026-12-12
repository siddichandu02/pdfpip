import { motion } from 'framer-motion';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { InfoPage, InfoSection } from '../components/info/InfoPage';
import { REPO_URL } from '../components/layout/Header';
import { Pip } from '../components/pip/Pip';
import { accessoryFor } from '../components/pip/accessories';
import { ToolIcon } from '../components/tools/ToolIcon';
import { accentDot } from '../components/ui/accent';
import { TOOLS, toolPath } from '../tools';
import { useDocumentTitle } from '../useDocumentTitle';
import { useI18n } from '../i18n';
import { useStillMotion } from '../useStillMotion';

/** The open source work PDFPip stands on, with each project's license. */
const CREDITS = [
  { name: 'pdf-lib', does: 'builds and edits every PDF', license: 'MIT' },
  { name: 'PDF.js', does: 'draws page previews', license: 'Apache 2.0' },
  { name: 'heic2any', does: 'opens iPhone photos', license: 'MIT' },
  { name: 'exifr', does: 'reads what a photo carries', license: 'MIT' },
  { name: 'JSZip', does: 'packs several files into one', license: 'MIT' },
  { name: 'three.js', does: 'folds Pip’s paper helpers in 3D', license: 'MIT' },
  { name: 'React, React Router, Framer Motion', does: 'the pages and the motion', license: 'MIT' },
  {
    name: 'Bricolage Grotesque, Plus Jakarta Sans, Caveat, Great Vibes',
    does: 'the type, served from this site',
    license: 'OFL',
  },
];

function MeetPip() {
  const still = useStillMotion();
  const [picked, setPicked] = useState(TOOLS[0]?.id ?? 'merge');
  const tool = TOOLS.find((t) => t.id === picked) ?? TOOLS[0];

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
            title={`Pip, ready for ${tool?.name ?? 'work'}`}
            className="h-44"
          />
        </motion.div>
        <p className="mt-3 text-center text-sm text-muted" aria-live="polite">
          Ready for <span className="font-semibold text-fg">{tool?.name}</span>
        </p>
      </div>
      <div>
        <p className="max-w-xl leading-relaxed text-muted">
          Pip is a fox folded from one sheet of paper. Instead of a spinner, Pip acts out each job
          while it runs: tossing pages in a pan for Merge, slicing a loaf of pages for Split,
          sitting on a suitcase until it zips for Compress. Pick a tool to see what Pip brings
          along.
        </p>
        <div role="radiogroup" aria-label="Tool for Pip" className="mt-5 flex flex-wrap gap-2">
          {TOOLS.map((t) => {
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
            Open {tool.name}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

export default function About() {
  useDocumentTitle(useI18n().t('pages.about'));

  return (
    <InfoPage
      title="Small tools, kept close."
      lede={
        <p>
          PDFPip is a set of free PDF and image tools that run in your browser. It exists because
          joining two PDFs or shrinking a photo should not mean handing the file to a
          stranger&rsquo;s server.
        </p>
      }
      aside={<Pip pose="wave" watch className="h-36" />}
    >
      <InfoSection id="pip-heading" title="Meet Pip">
        <MeetPip />
      </InfoSection>

      <InfoSection
        id="made-heading"
        title="Who makes it"
        intro="PDFPip is built and looked after by Chandu Siddi as an open source project. There is no company behind it, nothing to sell, and no plan to start charging."
      >
        <div className="flex flex-wrap gap-3">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center rounded-control bg-violet-fill px-5 font-semibold text-on-violet shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-glow-violet active:translate-y-0 active:scale-95"
          >
            Read the source on GitHub
          </a>
          <a
            href={`${REPO_URL}/issues`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center rounded-control border border-line-strong px-5 font-semibold transition-[transform,background-color] duration-200 hover:bg-fg/5 active:scale-95"
          >
            Suggest a tool or report a bug
          </a>
        </div>
      </InfoSection>

      <InfoSection
        id="credits-heading"
        title="Built on open source"
        intro="These projects do the heavy lifting. All of them are bundled with the site, so nothing is fetched from anywhere else."
      >
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {CREDITS.map((c) => (
            <li
              key={c.name}
              className="flex items-baseline justify-between gap-4 border-t border-line py-3"
            >
              <div className="min-w-0">
                <p className="font-semibold">{c.name}</p>
                <p className="text-sm text-muted">{c.does}</p>
              </div>
              <p className="shrink-0 text-xs font-semibold text-muted">
                <span className="sr-only">License: </span>
                {c.license}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-muted">
          PDFPip itself is released under the{' '}
          <a
            href={`${REPO_URL}/blob/main/LICENSE`}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-fg underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-fg"
          >
            MIT license
          </a>
          . This is version {__APP_VERSION__} (
          <a
            href={`${REPO_URL}/blob/main/CHANGELOG.md`}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-fg underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-fg"
          >
            what's new
          </a>
          ).
        </p>
      </InfoSection>
    </InfoPage>
  );
}
