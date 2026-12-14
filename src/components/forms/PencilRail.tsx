import { motion } from 'framer-motion';
import { useId } from 'react';
import { useI18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from '../ui/accent';

/**
 * How much of the form is filled, as a pencil that draws a wavy line across
 * the top of the panel. It moves a step with every answer.
 */
export function PencilRail({
  filled,
  total,
  accent,
}: {
  filled: number;
  total: number;
  accent: Accent;
}) {
  const { t } = useI18n();
  const still = useStillMotion();
  const wave = `wave-${useId().replace(/:/g, '')}`;
  const share = total > 0 ? filled / total : 0;
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 150, damping: 17 };
  return (
    <div
      role="progressbar"
      aria-label={t('forms.filledLabel')}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={filled}
      aria-valuetext={t('forms.filledOf', { filled, total })}
      className="relative h-11"
      data-testid="pencil-rail"
    >
      {/* The pencil is 34px wide, so the line runs over the rest. */}
      <div className="absolute inset-y-0 right-[34px] left-0">
        <div className="absolute inset-x-0 bottom-[7px] border-b-2 border-dotted border-line-strong" />
        <motion.div
          className="absolute bottom-[3px] left-0 h-2.5 overflow-hidden"
          initial={false}
          animate={{ width: `${share * 100}%` }}
          transition={spring}
        >
          <svg width="100%" height="10" aria-hidden="true">
            <defs>
              <pattern id={wave} width="16" height="10" patternUnits="userSpaceOnUse">
                <path
                  d="M0 6 q4 -6 8 0 t8 0"
                  stroke={`var(--${accent})`}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  fill="none"
                />
              </pattern>
            </defs>
            <rect width="100%" height="10" fill={`url(#${wave})`} />
          </svg>
        </motion.div>
        <motion.div
          className="absolute bottom-[7px] w-[34px]"
          initial={false}
          animate={{ left: `${share * 100}%` }}
          transition={spring}
        >
          <motion.svg
            key={still ? 'still' : filled}
            viewBox="0 0 40 40"
            className="block w-full origin-bottom-left overflow-visible"
            aria-hidden="true"
            animate={still ? undefined : { rotate: [0, -9, 6, 0] }}
            transition={{ duration: 0.45 }}
          >
            <g transform="translate(1 39) rotate(-48)">
              <path d="M0 0 L9 -5 V5 Z" fill="#f3d9b1" />
              <path d="M0 0 L3.6 -2 V2 Z" fill="#2b2440" />
              <rect x="9" y="-5" width="27" height="10" fill={`var(--${accent})`} />
              <rect x="9" y="-5" width="27" height="3.4" fill="#fff" opacity="0.3" />
              <rect x="36" y="-5.3" width="5" height="10.6" fill="#c9c4da" />
              <path d="M41 -5 h3 a5 5 0 0 1 0 10 h-3 z" fill="#ff9fb3" />
            </g>
          </motion.svg>
        </motion.div>
      </div>
    </div>
  );
}
