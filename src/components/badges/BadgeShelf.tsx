import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '../../i18n';
import { BADGE_IDS, progressOf, resetBadges } from '../../lib/badges';
import { accentDot } from '../ui/accent';
import { BADGE_ACCENT } from './badgeAccent';
import { PaperBadge } from './PaperBadge';
import { useBadges } from './useBadges';

/** The shelf's section id, so a link can jump straight to it. */
export const SHELF_ID = 'badges';

/**
 * Every badge on one shelf: earned ones folded and dated, the rest flat with
 * how to earn them (and how far along, for the ones that count).
 */
export function BadgeShelf() {
  const { t, tn, locale } = useI18n();
  const state = useBadges();
  const { hash } = useLocation();
  const ref = useRef<HTMLUListElement>(null);
  const [cleared, setCleared] = useState(false);
  const earnedCount = BADGE_IDS.filter((id) => state.earned[id] !== undefined).length;
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });

  useEffect(() => {
    if (hash === `#${SHELF_ID}`) ref.current?.scrollIntoView({ block: 'center' });
  }, [hash]);

  return (
    <div>
      <p className="text-sm font-semibold text-muted">
        {tn('badges.count', earnedCount, { total: BADGE_IDS.length })}
      </p>
      <ul ref={ref} className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
        {BADGE_IDS.map((id) => {
          const at = state.earned[id];
          const earned = at !== undefined;
          const progress = earned ? null : progressOf(id, state);
          return (
            <li key={id} className="flex flex-col items-center text-center" data-earned={earned}>
              <PaperBadge
                id={id}
                earned={earned}
                className="size-24 transition-transform duration-300 hover:-rotate-6 sm:size-28"
              />
              <p className="mt-3 font-display text-lg leading-tight font-bold">
                {t(`badges.name.${id}`)}
              </p>
              <p className="mt-1 max-w-[14rem] text-sm leading-snug text-muted">
                {t(`badges.how.${id}`)}
              </p>
              <p className="mt-2 text-xs font-semibold text-muted">
                {earned ? (
                  <span className="inline-flex items-center gap-1.5 text-fg">
                    <span
                      className={`size-1.5 rounded-full ${accentDot[BADGE_ACCENT[id]]}`}
                      aria-hidden="true"
                    />
                    {t('badges.earnedOn', { date: date.format(at) })}
                  </span>
                ) : progress ? (
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="relative h-1.5 w-14 overflow-hidden rounded-full bg-fg/10"
                      aria-hidden="true"
                    >
                      <span
                        className={`absolute inset-y-0 left-0 rounded-full ${accentDot[BADGE_ACCENT[id]]}`}
                        style={{ width: `${(progress.have / progress.need) * 100}%` }}
                      />
                    </span>
                    {t('badges.progress', progress)}
                  </span>
                ) : (
                  t('badges.notYet')
                )}
              </p>
            </li>
          );
        })}
      </ul>
      {state.done > 0 ? (
        <button
          type="button"
          onClick={() => {
            resetBadges();
            setCleared(true);
          }}
          className="mt-10 rounded-lg text-sm font-semibold text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-fg"
        >
          {t('badges.startOver')}
        </button>
      ) : null}
      <p role="status" className="mt-3 text-sm text-muted">
        {cleared && state.done === 0 ? t('badges.cleared') : ''}
      </p>
    </div>
  );
}
