import { motion } from 'framer-motion';
import { inkOn, uniqueNames, type Swatch } from '../../lib/image/palette';
import { useI18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';

/**
 * The palette as a strip of paint chips. On wider screens each chip is as
 * wide as its share of the photo; on phones they sit in an even grid. A click
 * picks a chip and copies its hex code.
 */
export function ChipStrip({
  swatches,
  active,
  copied,
  onActive,
  onCopy,
  onRemove,
}: {
  swatches: readonly Swatch[];
  active: number | null;
  copied: string | null;
  onActive: (i: number | null) => void;
  onCopy: (i: number) => void;
  onRemove: (i: number) => void;
}) {
  const { t } = useI18n();
  const still = useStillMotion();
  const names = uniqueNames(swatches);
  return (
    <ul
      aria-label={t('colors.strip')}
      className={`grid grid-cols-3 gap-1.5 min-[420px]:grid-cols-4 ${
        swatches.length > 8 ? 'sm:grid-cols-6' : 'sm:flex sm:gap-1'
      }`}
      data-testid="chip-strip"
      onPointerLeave={() => onActive(null)}
    >
      {swatches.map((s, i) => {
        const ink = inkOn(s.rgb);
        const on = active === i;
        const share = Math.round(s.share * 100);
        const wasCopied = copied === `chip-${s.hex}-${i}`;
        return (
          <motion.li
            key={`${s.hex}-${i}`}
            layout={!still}
            className="relative min-w-0 sm:min-w-[4.75rem]"
            // Wider for more used colours, gently, so small ones still show their code.
            style={{ flexGrow: s.picked ? 1 : 1 + s.share * 6, flexBasis: 0 }}
            initial={still ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              type: 'spring',
              stiffness: 380,
              damping: 30,
              delay: still ? 0 : i * 0.03,
            }}
            data-hex={s.hex}
          >
            <motion.button
              type="button"
              onClick={() => onCopy(i)}
              onPointerEnter={() => onActive(i)}
              onFocus={() => onActive(i)}
              aria-label={
                s.picked
                  ? t('colors.chipPicked', { name: names[i] ?? '', hex: s.hex.toUpperCase() })
                  : t('colors.chipShare', {
                      name: names[i] ?? '',
                      hex: s.hex.toUpperCase(),
                      share,
                    })
              }
              aria-current={on ? 'true' : undefined}
              animate={{ y: on && !still ? -6 : 0 }}
              whileTap={still ? undefined : { scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 520, damping: 26 }}
              className="group flex h-28 w-full flex-col justify-end rounded-2xl p-2.5 text-left shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)] sm:h-40 sm:p-3"
              style={{ background: s.hex, color: ink }}
            >
              <span className="block truncate font-display text-sm font-bold tracking-tight sm:text-base">
                {wasCopied ? t('colors.copied') : s.hex.toUpperCase()}
              </span>
              <span className="block truncate text-xs opacity-75">
                {s.picked ? t('colors.picked') : `${Math.max(1, share)}%`}
              </span>
            </motion.button>
            {s.picked ? (
              <button
                type="button"
                onClick={() => onRemove(i)}
                aria-label={t('colors.remove', { hex: s.hex.toUpperCase() })}
                className="absolute top-1.5 right-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/25 text-white backdrop-blur-sm hover:bg-black/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)]"
              >
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </button>
            ) : null}
          </motion.li>
        );
      })}
    </ul>
  );
}
