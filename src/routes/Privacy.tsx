import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { REPO_URL } from '../components/layout/Header';
import { InfoPage, InfoSection } from '../components/info/InfoPage';
import { Pip } from '../components/pip/Pip';
import { PrivacyDiagram } from '../components/privacy/PrivacyDiagram';
import { PrivacyProof } from '../components/privacy/PrivacyProof';
import { useToast } from '../components/ui';
import { forgetSettings, savedSettings } from '../lib/savedSettings';
import { useDocumentTitle } from '../useDocumentTitle';
import { useI18n } from '../i18n';
import { useStillMotion } from '../useStillMotion';

/** Things the site does not have at all. */
const NEVER = [
  {
    title: 'Nothing sent',
    body: 'There is no server program to receive a file. Tools run in this tab.',
  },
  { title: 'No analytics', body: 'No counters, no heatmaps, no "anonymous usage data".' },
  { title: 'No cookies', body: 'None set by us and none by anyone else, so no banner either.' },
  { title: 'No accounts', body: 'Nothing to sign up for, so there is no email to leak.' },
  {
    title: 'No outside requests',
    body: 'Fonts and code come from this site. Nothing calls another one.',
  },
  { title: 'No ads', body: 'Nobody is paying to know what you open here.' },
];

/** Steps for checking it yourself. A real sequence, so it is numbered. */
const TRY_IT = [
  'Open any tool and add a file.',
  'Turn off your Wi-Fi or switch on flight mode.',
  'Press the button. The tool still finishes and saves your file.',
];

function Tick() {
  return (
    <svg viewBox="0 0 16 16" className="mt-1 size-4 shrink-0 text-mint" aria-hidden="true">
      <path
        d="m3.5 8.5 3 3 6-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SavedOnDevice() {
  const { toast } = useToast();
  const still = useStillMotion();
  const [saved, setSaved] = useState(() => savedSettings());

  const forget = () => {
    const n = forgetSettings();
    setSaved([]);
    toast({
      title: n === 1 ? 'Forgot 1 setting' : `Forgot ${n} settings`,
      description: 'The theme you see now stays until you reload.',
      tone: 'success',
    });
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-[22px] border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-6">
        <h3 className="font-display text-lg font-bold tracking-tight">On this device</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          A few small settings, kept in this browser&rsquo;s storage. They never leave it.
        </p>
        <ul className="mt-4 space-y-2 text-sm" data-testid="saved-settings">
          <AnimatePresence initial={false}>
            {saved.map((s) => (
              <motion.li
                key={s.key}
                exit={still ? { opacity: 0 } : { opacity: 0, x: 24, height: 0 }}
                transition={{ duration: 0.2 }}
                className="flex gap-2.5"
              >
                <Tick />
                {s.label}
              </motion.li>
            ))}
          </AnimatePresence>
          {saved.length === 0 ? <li className="text-muted">Nothing saved right now.</li> : null}
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          After your first visit the browser also keeps a copy of the site&rsquo;s own code, so the
          tools open with no connection. That copy never holds anything you open.
        </p>
        <button
          type="button"
          onClick={forget}
          disabled={saved.length === 0}
          className="mt-5 inline-flex h-10 items-center rounded-control border border-line-strong px-4 text-sm font-semibold transition-[transform,background-color] duration-200 hover:bg-fg/5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100"
        >
          Forget my settings
        </button>
      </div>
      <div className="rounded-[22px] border border-dashed border-line-strong p-5 sm:p-6">
        <h3 className="font-display text-lg font-bold tracking-tight">On our side</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Nothing. There is no database and no log of what you open.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          The site is hosted on GitHub Pages. Like any web host, GitHub sees that a browser asked
          for the page (its address and the time) and handles that under{' '}
          <a
            href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-fg underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-fg"
          >
            its privacy statement
          </a>
          . It never sees your files, because they are not part of any request.
        </p>
      </div>
    </div>
  );
}

export default function Privacy() {
  useDocumentTitle(useI18n().t('pages.privacy'));

  return (
    <InfoPage
      title="We never see your files."
      lede={
        <p>
          Not because we promise to look away, but because they never reach us. Every tool runs on
          your own device, inside this browser tab. Here is how that works, and how to check it.
        </p>
      }
      aside={<Pip accessory="sunglasses" watch className="h-36" />}
    >
      <InfoSection
        id="trip-heading"
        title="The trip your file takes"
        intro="When you use a tool, your file makes four stops. All four are on your device."
      >
        <PrivacyDiagram />
      </InfoSection>

      <InfoSection
        id="check-heading"
        title="Check it yourself"
        intro="This reading comes from your browser's own record of every request this page has made. If anything went to another site, it would turn coral and name it."
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
          <PrivacyProof />
          <div>
            <ol className="space-y-3">
              {TRY_IT.map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-7 shrink-0 place-items-center rounded-full bg-mint/15 text-sm font-bold text-mint ring-1 ring-mint/30"
                  >
                    {i + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-sm leading-relaxed text-muted">
              Curious how it is built? Open your browser&rsquo;s developer tools and watch the
              Network tab while a tool runs, or{' '}
              <a
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-fg underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-fg"
              >
                read the source code
              </a>
              .
            </p>
          </div>
        </div>
      </InfoSection>

      <InfoSection id="never-heading" title="What this site does not have">
        <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {NEVER.map((n) => (
            <div key={n.title} className="border-t border-line pt-4">
              <dt className="font-display text-lg font-bold tracking-tight">{n.title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted">{n.body}</dd>
            </div>
          ))}
        </dl>
      </InfoSection>

      <InfoSection id="kept-heading" title="What is kept, and where">
        <SavedOnDevice />
      </InfoSection>
    </InfoPage>
  );
}
