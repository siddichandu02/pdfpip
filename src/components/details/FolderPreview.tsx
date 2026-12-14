import { AnimatePresence, motion } from 'framer-motion';
import { cleanEdits, isWipe, type DetailEdits, type PdfDetails } from '../../lib/pdf/doc-details';
import { useI18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import { shortDate } from './dates';

export interface FolderPreviewProps {
  details: PdfDetails;
  edits: DetailEdits;
  fileName: string;
}

/* The folder is a paper object, so it keeps its own colours in both themes. */
const MANILA = '#f2d398';
const MANILA_BACK = '#e4bd76';
const INK = '#2b2440';
const INK_SOFT = '#5d5470';

/**
 * A manila folder that shows what the saved PDF will say about itself. The
 * title is written on the sticker on the tab and is relabelled (old sticker
 * peels off, new one lands) as the user types; the rest is written on the
 * front. After "Remove all" the front is bare and carries a "No details" stamp.
 */
export function FolderPreview({ details, edits, fileName }: FolderPreviewProps) {
  const { t } = useI18n();
  const still = useStillMotion();
  const e = cleanEdits(edits);
  const wiped = isWipe(e);
  const apps = e.keepApps ? [details.creator, details.producer].filter(Boolean) : [];
  const created = e.keepDates ? details.created : null;
  const modified = e.keepDates ? details.modified : null;
  const custom = e.keepCustom ? details.custom : [];
  const sticker = still
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: -14, rotate: -7, scale: 1.06 },
        animate: { opacity: 1, y: 0, rotate: -1.5, scale: 1 },
        exit: { opacity: 0, y: 8, rotate: 6, x: 18, transition: { duration: 0.18 } },
      };

  return (
    <figure
      className="relative mx-auto w-full max-w-[26rem] select-none"
      aria-label={t('details.folderLabel')}
      data-testid="folder-preview"
      data-wiped={wiped}
    >
      <div className="relative pt-[2.6rem]" style={{ color: INK }}>
        {/* Back panel with its tab, and a sheet peeking out. */}
        <div
          className="absolute top-0 left-[6%] h-[3.4rem] w-[64%] rounded-t-[0.9rem]"
          style={{ background: MANILA_BACK }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 top-[2.6rem] bottom-0 rounded-[1.1rem] rounded-tl-none shadow-soft"
          style={{ background: MANILA_BACK }}
          aria-hidden="true"
        />
        <div
          className="absolute top-[1.9rem] right-[9%] h-24 w-[62%] rotate-[3deg] rounded-md bg-[#fffdf7] shadow-soft"
          aria-hidden="true"
        >
          <div className="mx-4 mt-3 space-y-1.5">
            <div className="h-1 w-3/4 rounded bg-[#d9d3e6]" />
            <div className="h-1 w-1/2 rounded bg-[#e3def0]" />
          </div>
        </div>

        {/* The sticker on the tab: the title. */}
        <div className="absolute top-[0.55rem] left-[9%] z-10 w-[58%]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.p
              key={e.title || '(none)'}
              data-part="label"
              {...sticker}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="truncate rounded-[0.35rem] bg-[#fffdf7] px-2.5 py-1 font-display text-[0.95rem] leading-snug font-bold shadow-[0_1px_0_rgba(43,36,64,0.12),0_3px_8px_-4px_rgba(43,36,64,0.4)]"
              style={{ color: e.title ? INK : INK_SOFT }}
            >
              {e.title || t('details.noTitle')}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Front panel. */}
        <div
          className="relative z-[5] mt-6 min-h-[13.5rem] overflow-hidden rounded-[1.1rem] px-5 pt-5 pb-4 shadow-[0_-1px_0_rgba(255,255,255,0.5)_inset,0_10px_30px_-14px_rgba(43,36,64,0.55)] sm:px-6"
          style={{ background: MANILA }}
        >
          <p className="truncate text-xs font-semibold" style={{ color: INK_SOFT }}>
            {fileName}
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            <Line term={t('details.by')} value={e.author} />
            <Line term={t('details.about')} value={e.subject} clamp />
          </dl>
          {e.keywords.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={t('details.folderKeywords')}>
              {e.keywords.slice(0, 8).map((k, i) => (
                <li
                  key={k}
                  className="rounded-[0.3rem] bg-[#fffdf7]/85 px-2 py-0.5 text-xs font-semibold"
                  style={{ rotate: `${i % 2 ? 1.5 : -1.5}deg` }}
                >
                  {k}
                </li>
              ))}
              {e.keywords.length > 8 ? (
                <li className="px-1 py-0.5 text-xs" style={{ color: INK_SOFT }}>
                  +{e.keywords.length - 8}
                </li>
              ) : null}
            </ul>
          ) : null}

          {apps.length || created || modified || custom.length ? (
            <div
              className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-dashed pt-3 text-xs"
              style={{ borderColor: 'rgba(43,36,64,0.25)', color: INK_SOFT }}
            >
              {apps.length ? <span>{t('details.madeWith', { apps: apps.join(', ') })}</span> : null}
              {created ? <span>{t('details.created', { date: shortDate(created) })}</span> : null}
              {modified ? <span>{t('details.changed', { date: shortDate(modified) })}</span> : null}
              {custom.slice(0, 3).map((c) => (
                <span key={c.key}>
                  {c.key}: {c.value}
                </span>
              ))}
            </div>
          ) : null}

          <AnimatePresence>
            {wiped ? (
              <motion.div
                key="stamp"
                data-part="clean-stamp"
                initial={still ? { opacity: 0 } : { opacity: 0, scale: 1.8, rotate: -24 }}
                animate={{ opacity: 1, scale: 1, rotate: -12 }}
                exit={{ opacity: 0 }}
                transition={{ type: 'spring', stiffness: 520, damping: 18 }}
                className="pointer-events-none absolute right-5 bottom-5 rounded-lg border-[3px] border-[#c2304f] px-3 py-1 font-display text-lg font-extrabold text-[#c2304f] opacity-90"
              >
                {t('details.stamp')}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </figure>
  );
}

function Line({ term, value, clamp = false }: { term: string; value: string; clamp?: boolean }) {
  if (!value) return null;
  return (
    <div className="flex gap-2">
      <dt className="w-12 shrink-0" style={{ color: INK_SOFT }}>
        {term}
      </dt>
      <dd className={`min-w-0 font-semibold ${clamp ? 'line-clamp-2' : 'truncate'}`}>{value}</dd>
    </div>
  );
}
