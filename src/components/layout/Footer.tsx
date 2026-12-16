import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../../i18n';
import { INFO_PAGES } from '../info/pages';
import { requestTour } from '../tour/tourRequest';
import { GitHubIcon, REPO_URL } from './Header';

const PROMISES = ['device', 'tracking', 'accounts'] as const;

export function Footer() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <footer className="relative z-10 mt-24 border-t border-line pb-[env(safe-area-inset-bottom)] later [contain-intrinsic-size:auto_200px]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-8 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="font-display text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">
            {t('footer.line')}
          </p>
          <ul
            className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted"
            aria-label={t('footer.promise')}
          >
            {PROMISES.map((p) => (
              <li key={p} className="flex items-center gap-2">
                <svg viewBox="0 0 16 16" className="size-4 text-mint" aria-hidden="true">
                  <path
                    d="m3.5 8.5 3 3 6-7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {t(`footer.promises.${p}`)}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
          <Link to="/" className="rounded-md transition-colors hover:text-fg">
            {t('footer.allTools')}
          </Link>
          {INFO_PAGES.map((p) => (
            <Link key={p.path} to={p.path} className="rounded-md transition-colors hover:text-fg">
              {t(p.key)}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => {
              requestTour();
              navigate('/');
            }}
            className="rounded-md transition-colors hover:text-fg"
          >
            {t('footer.showAround')}
          </button>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md transition-colors hover:text-fg"
          >
            <GitHubIcon className="size-4" />
            {t('footer.source')}
          </a>
          <a
            href={`${REPO_URL}/blob/main/LICENSE`}
            target="_blank"
            rel="noreferrer"
            className="rounded-md transition-colors hover:text-fg"
          >
            {t('footer.license')}
          </a>
        </div>
      </div>
    </footer>
  );
}
