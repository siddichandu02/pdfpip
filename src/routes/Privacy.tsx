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

/** Things the site does not have at all (keys under privacyPage.never). */
const NEVER = ['sent', 'analytics', 'cookies', 'accounts', 'requests', 'ads'] as const;

/** Steps for checking it yourself. A real sequence, so it is numbered. */
const TRY_IT = ['try1', 'try2', 'try3'] as const;

const SLOT = '\u0000';

/** A sentence with a {link} slot, split around it so a real link can sit there. */
function aroundLink(text: string): [string, string] {
  const [before = '', after = ''] = text.split(SLOT);
  return [before, after];
}

const linkClass =
  'font-semibold text-fg underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-fg';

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
  const { t, tn } = useI18n();
  const still = useStillMotion();
  const [saved, setSaved] = useState(() => savedSettings());

  const [hostBefore, hostAfter] = aroundLink(t('privacyPage.host', { link: SLOT }));

  const forget = () => {
    const n = forgetSettings();
    setSaved([]);
    toast({
      title: tn('privacyPage.forgot', n),
      description: t('privacyPage.forgotNote'),
      tone: 'success',
    });
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-[22px] border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-6">
        <h3 className="font-display text-lg font-bold tracking-tight">
          {t('privacyPage.deviceTitle')}
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-muted">{t('privacyPage.deviceIntro')}</p>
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
                {t(`privacyPage.saved.${s.name}`)}
              </motion.li>
            ))}
          </AnimatePresence>
          {saved.length === 0 ? (
            <li className="text-muted">{t('privacyPage.nothingSaved')}</li>
          ) : null}
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-muted">{t('privacyPage.offlineCopy')}</p>
        <button
          type="button"
          onClick={forget}
          disabled={saved.length === 0}
          className="mt-5 inline-flex h-10 items-center rounded-control border border-line-strong px-4 text-sm font-semibold transition-[transform,background-color] duration-200 hover:bg-fg/5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100"
        >
          {t('privacyPage.forget')}
        </button>
      </div>
      <div className="rounded-[22px] border border-dashed border-line-strong p-5 sm:p-6">
        <h3 className="font-display text-lg font-bold tracking-tight">
          {t('privacyPage.oursTitle')}
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-muted">{t('privacyPage.oursIntro')}</p>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          {hostBefore}
          <a
            href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement"
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            {t('privacyPage.hostLink')}
          </a>
          {hostAfter}
        </p>
      </div>
    </div>
  );
}

export default function Privacy() {
  const { t } = useI18n();
  useDocumentTitle(t('pages.privacy'));
  const [curiousBefore, curiousAfter] = aroundLink(t('privacyPage.curious', { link: SLOT }));

  return (
    <InfoPage
      title={t('privacyPage.title')}
      lede={<p>{t('privacyPage.lede')}</p>}
      aside={<Pip accessory="sunglasses" watch className="h-36" />}
    >
      <InfoSection
        id="trip-heading"
        title={t('privacyPage.tripTitle')}
        intro={t('privacyPage.tripIntro')}
      >
        <PrivacyDiagram />
      </InfoSection>

      <InfoSection
        id="check-heading"
        title={t('privacyPage.checkTitle')}
        intro={t('privacyPage.checkIntro')}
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
                  <span className="pt-0.5 leading-relaxed">{t(`privacyPage.${step}`)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-sm leading-relaxed text-muted">
              {curiousBefore}
              <a href={REPO_URL} target="_blank" rel="noreferrer" className={linkClass}>
                {t('privacyPage.readSource')}
              </a>
              {curiousAfter}
            </p>
          </div>
        </div>
      </InfoSection>

      <InfoSection id="never-heading" title={t('privacyPage.neverTitle')}>
        <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {NEVER.map((n) => (
            <div key={n} className="border-t border-line pt-4">
              <dt className="font-display text-lg font-bold tracking-tight">
                {t(`privacyPage.never.${n}Title`)}
              </dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted">
                {t(`privacyPage.never.${n}`)}
              </dd>
            </div>
          ))}
        </dl>
      </InfoSection>

      <InfoSection id="kept-heading" title={t('privacyPage.keptTitle')}>
        <SavedOnDevice />
      </InfoSection>
    </InfoPage>
  );
}
