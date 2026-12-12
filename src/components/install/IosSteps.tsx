import { useI18n } from '../../i18n';

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="inline size-[1.15em] -translate-y-px align-middle text-sky"
      aria-hidden="true"
    >
      <path
        d="M12 15V4m0 0L8 8m4-4 4 4M7 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** How to add the site to the home screen in Safari on iPhone and iPad. */
export function IosSteps({ className = '' }: { className?: string }) {
  const { t } = useI18n();
  return (
    <ol className={`space-y-1.5 text-[0.95rem] ${className}`} data-testid="install-steps">
      <li>
        <span className="font-semibold">1.</span> {t('install.iosTap')} <ShareIcon />{' '}
        <span className="font-semibold">{t('install.iosShare')}</span> {t('install.iosToolbar')}
      </li>
      <li>
        <span className="font-semibold">2.</span> {t('install.iosChoose')}{' '}
        <span className="font-semibold">{t('install.iosAdd')}</span>.
      </li>
    </ol>
  );
}
