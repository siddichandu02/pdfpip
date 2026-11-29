import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useMedia } from '../../useMedia';
import { useStillMotion } from '../../useStillMotion';

/** The four stops a file makes, all inside the visitor's own device. */
const DEVICE_STOPS = [
  { id: 'file', label: 'Your file', note: 'picked or dropped' },
  { id: 'tab', label: 'This tab', note: 'reads it into memory' },
  { id: 'cpu', label: 'Your processor', note: 'does the work' },
  { id: 'save', label: 'Downloads', note: 'the result lands here' },
] as const;

/** One lap of the paper token round the device, in seconds. */
const LAP = 6.4;

function StopIcon({ id }: { id: (typeof DEVICE_STOPS)[number]['id'] }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
      {id === 'file' ? (
        <>
          <path d="M9 4h10l6 6v18H9z" {...common} />
          <path d="M19 4v6h6" {...common} />
        </>
      ) : id === 'tab' ? (
        <>
          <rect x="4" y="7" width="24" height="19" rx="3" {...common} />
          <path d="M4 12h24M8 9.5h.01M11 9.5h.01" {...common} />
        </>
      ) : id === 'cpu' ? (
        <>
          <rect x="9" y="9" width="14" height="14" rx="2" {...common} />
          <rect x="13" y="13" width="6" height="6" rx="1" {...common} />
          <path d="M13 5v4M19 5v4M13 23v4M19 23v4M5 13h4M5 19h4M23 13h4M23 19h4" {...common} />
        </>
      ) : (
        <>
          <path
            d="M5 10a2 2 0 0 1 2-2h6l2 3h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"
            {...common}
          />
          <path d="M16 14v7m-3-3 3 3 3-3" {...common} />
        </>
      )}
    </svg>
  );
}

/** A small folded sheet that travels the loop. */
function Sheet({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 24" className={`h-6 w-5 drop-shadow ${className}`} aria-hidden="true">
      <path d="M2 1h11l5 5v17H2z" fill="currentColor" />
      <path d="M13 1v5h5z" fill="white" fillOpacity="0.55" />
    </svg>
  );
}

function Lane({
  vertical,
  children,
  label,
  className = '',
}: {
  vertical: boolean;
  children: ReactNode;
  label: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative flex items-center gap-3 ${
        vertical ? 'flex-row' : 'flex-col'
      } ${className}`}
    >
      <div className={`relative overflow-hidden ${vertical ? 'h-24 w-6' : 'h-6 w-full min-w-24'}`}>
        {children}
      </div>
      <p className={`text-xs leading-snug font-semibold ${vertical ? 'max-w-44' : 'text-center'}`}>
        {label}
      </p>
    </div>
  );
}

/**
 * How a file moves when you use a tool: it loops round inside your device and
 * the only thing that ever crosses the edge is the app's own code, coming in.
 * The one orchestrated motion on the privacy page; still with reduced motion.
 */
export function PrivacyDiagram({ className = '' }: { className?: string }) {
  const still = useStillMotion();
  // Below md the parts stack, so the lanes between them run up and down.
  const stacked = useMedia('(max-width: 767px)');
  const stops = DEVICE_STOPS.length;
  // Token positions at the middle of each stop, then a quiet beat before it repeats.
  const at = DEVICE_STOPS.map((_, i) => `${((i + 0.5) / stops) * 100}%`);
  const first = at[0] ?? '0%';
  const last = at[stops - 1] ?? '100%';

  return (
    <figure
      className={`grid items-stretch gap-4 md:grid-cols-[minmax(0,1fr)_8.5rem_15rem] md:gap-3 ${className}`}
      aria-labelledby="privacy-diagram-caption"
      data-testid="privacy-diagram"
    >
      {/* Your device: the whole trip happens in here. */}
      <div className="relative rounded-[24px] border-2 border-mint/45 bg-surface p-4 shadow-soft backdrop-blur-xl sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-lg font-bold tracking-tight">Your device</p>
          <p className="rounded-full bg-mint/12 px-2.5 py-0.5 text-xs font-semibold text-mint ring-1 ring-mint/30">
            Files stay in here
          </p>
        </div>
        <div className="relative mt-5">
          {/* The track the sheet runs along. */}
          <div
            aria-hidden="true"
            className="absolute top-[22px] right-[12.5%] left-[12.5%] border-t-2 border-dashed border-line-strong"
          />
          {still ? null : (
            <motion.div
              aria-hidden="true"
              data-testid="diagram-token"
              className="absolute top-[10px] -translate-x-1/2"
              initial={{ left: first }}
              animate={{
                left: [...at, last, first],
                opacity: [0, 1, 1, 1, 1, 0, 0],
                y: [0, -8, 0, -8, 0, 0, 0],
              }}
              transition={{
                duration: LAP,
                times: [0, 0.18, 0.4, 0.62, 0.8, 0.92, 1],
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              <motion.span
                className="block"
                animate={{ color: ['#7C5CFF', '#7C5CFF', '#3DDC97', '#3DDC97'] }}
                transition={{
                  duration: LAP,
                  times: [0, 0.5, 0.62, 1],
                  repeat: Infinity,
                }}
              >
                <Sheet />
              </motion.span>
            </motion.div>
          )}
          <ol className="relative grid grid-cols-4 gap-1">
            {DEVICE_STOPS.map((s, i) => (
              <li key={s.id} className="flex flex-col items-center text-center">
                <span
                  className={`grid size-11 place-items-center rounded-2xl border border-line-strong bg-canvas-raised shadow-soft ${
                    i === 2 ? 'text-violet-ink' : i === 3 ? 'text-mint' : 'text-fg'
                  }`}
                >
                  <StopIcon id={s.id} />
                </span>
                <span className="mt-2 text-[13px] leading-tight font-semibold">{s.label}</span>
                <span className="mt-0.5 hidden text-xs leading-snug text-muted sm:block">
                  {s.note}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* The edge of the device: code comes in, files never go out. */}
      <div className="flex flex-col justify-center gap-4 px-2 md:px-0" aria-hidden="true">
        <Lane
          vertical={stacked}
          label={<span className="text-violet-ink">App code comes in, once</span>}
        >
          <div
            className={`absolute bg-violet/25 ${
              stacked
                ? 'inset-y-0 left-1/2 w-0.5 -translate-x-1/2'
                : 'inset-x-0 top-1/2 h-0.5 -translate-y-1/2'
            }`}
          />
          {still
            ? null
            : [0, 1, 2].map((n) => (
                <motion.span
                  key={n}
                  className={`absolute size-2 rounded-[3px] bg-violet ${
                    stacked ? 'left-1/2 -ml-1' : 'top-1/2 -mt-1'
                  }`}
                  initial={stacked ? { top: '100%' } : { left: '100%' }}
                  animate={stacked ? { top: ['100%', '-10%'] } : { left: ['100%', '-10%'] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'linear', delay: n * 0.8 }}
                />
              ))}
        </Lane>
        <Lane vertical={stacked} label={<span className="text-coral">Files have no way out</span>}>
          <div
            className={`absolute border-coral/40 ${
              stacked
                ? 'inset-y-0 left-1/2 -translate-x-1/2 border-l-2 border-dashed'
                : 'inset-x-0 top-1/2 -translate-y-1/2 border-t-2 border-dashed'
            }`}
          />
          {/* The stop bar right at the device's edge. */}
          <span
            className={`absolute rounded-full bg-coral ${
              stacked ? 'top-[22%] left-0 h-1 w-6' : 'top-0 left-[22%] h-6 w-1'
            }`}
          />
          {still ? null : (
            <motion.span
              className={`absolute size-2 rounded-[3px] bg-coral ${
                stacked ? 'left-1/2 -ml-1' : 'top-1/2 -mt-1'
              }`}
              initial={stacked ? { top: '-4%' } : { left: '-4%' }}
              animate={
                stacked
                  ? { top: ['-4%', '14%', '-4%'], opacity: [0, 1, 0] }
                  : { left: ['-4%', '14%', '-4%'], opacity: [0, 1, 0] }
              }
              transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 1.2, ease: 'easeOut' }}
            />
          )}
        </Lane>
      </div>

      {/* The site: a folder of static files and nothing else. */}
      <div className="rounded-[24px] border border-dashed border-line-strong p-4 sm:p-5">
        <p className="font-display text-lg font-bold tracking-tight">The PDFPip site</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Plain files on GitHub Pages: the page, its styles and its code. No server program, no
          database, nowhere to put a file.
        </p>
      </div>

      <figcaption id="privacy-diagram-caption" className="sr-only">
        Your file goes from your device, into this browser tab, through your own processor and into
        your Downloads folder. The only thing that crosses to the PDFPip site is the app's code
        coming to you. Nothing goes back.
      </figcaption>
    </figure>
  );
}
