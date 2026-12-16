import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n';
import type { BadgeId } from '../../lib/badges';
import { useStillMotion } from '../../useStillMotion';
import { PaperBadge } from './PaperBadge';

/**
 * The badges a result just earned, folded up at the foot of the done card.
 * Each rosette unfolds into place one after the other.
 */
export function BadgeNews({ fresh }: { fresh: BadgeId[] }) {
  const { t } = useI18n();
  const still = useStillMotion();
  if (fresh.length === 0) return null;
  const names = fresh.map((id) => t(`badges.name.${id}`));
  return (
    <div
      role="status"
      className="mx-auto mt-7 flex max-w-sm items-center gap-4 rounded-2xl border border-line bg-canvas/40 p-3 pr-5 text-left"
      data-testid="badge-news"
    >
      <div className="flex shrink-0 -space-x-5">
        {fresh.map((id, i) => (
          <motion.div
            key={id}
            initial={still ? { opacity: 0 } : { rotateY: 90, rotate: -30, scale: 0.6 }}
            animate={still ? { opacity: 1 } : { rotateY: 0, rotate: 0, scale: 1 }}
            transition={
              still
                ? { duration: 0.2 }
                : { type: 'spring', stiffness: 260, damping: 14, delay: 0.5 + i * 0.25 }
            }
            style={{ zIndex: fresh.length - i }}
          >
            <PaperBadge id={id} earned className="size-14" />
          </motion.div>
        ))}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted">
          {fresh.length > 1 ? t('badges.newMany') : t('badges.newOne')}
        </p>
        <p className="font-display text-lg leading-tight font-bold">{names.join(', ')}</p>
        <Link
          to="/about#badges"
          className="mt-0.5 inline-block rounded text-sm font-semibold text-violet-ink underline-offset-4 hover:underline"
        >
          {t('badges.seeAll')}
        </Link>
      </div>
    </div>
  );
}
