/*
 * A quiet slip above the file list when the files are big for this device.
 * It never blocks anything; it says what to expect and what to do if the
 * browser runs out of memory.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../i18n';
import { useStillMotion } from '../../useStillMotion';
import { deviceMemory, sizeHint } from './sizeCheck';

export function SizeHeadsUp({
  files,
  kind,
  memory = deviceMemory(),
}: {
  files: readonly { name: string; size: number }[];
  kind: 'pdf' | 'image';
  /** Device memory in GB; read from the browser unless given. */
  memory?: number;
}) {
  const still = useStillMotion();
  const { t } = useI18n();
  const hint = sizeHint(files, kind, memory, t);
  return (
    <AnimatePresence initial={false}>
      {hint ? (
        <motion.div
          key="heads-up"
          initial={still ? { opacity: 0 } : { opacity: 0, height: 0 }}
          animate={still ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
          exit={still ? { opacity: 0 } : { opacity: 0, height: 0 }}
          transition={{ duration: 0.22 }}
          className="overflow-hidden"
        >
          <p
            role="note"
            data-testid="size-heads-up"
            className="mb-4 flex items-start gap-3 rounded-2xl border border-sunshine/45 bg-sunshine/10 px-4 py-3 text-sm leading-relaxed"
          >
            <WeightIcon />
            <span>{hint}</span>
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** A little paper weight with a tag: heavy, not broken. */
function WeightIcon() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 size-5 shrink-0 text-sunshine" aria-hidden="true">
      <path
        d="M9 7a3 3 0 1 1 6 0M6.2 9h11.6l2.2 11H4z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d="M9.5 15.5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
