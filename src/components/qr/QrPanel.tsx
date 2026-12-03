import { motion } from 'framer-motion';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { makeGrid, printCm } from '../../lib/qr/code';
import { contentProblem, payloadOf, type QrContent } from '../../lib/qr/content';
import type { QrLook } from '../../lib/qr/picture';
import { useStillMotion } from '../../useStillMotion';
import { useScanCheck, type ScanState } from '../../workers/useScanCheck';
import { ActionDock } from '../drop/ActionDock';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { prefetchHelpers3D } from '../wait/scenes/three';
import { ContentFields } from './ContentFields';
import type { PngSize, QrDesign } from './drawQr';
import { LookFields } from './LookFields';
import type { QrLogo } from './logo';
import { QrPreview } from './QrPreview';

const KIND_WORD = { link: 'link', text: 'text', wifi: 'Wi-Fi' } as const;

/** Shown faintly until there is something to encode. */
const sampleGrid = makeGrid('https://example.com', 'M');
const SAMPLE: QrDesign | null = sampleGrid && {
  text: '',
  grid: sampleGrid,
  look: { shape: 'soft', ink: '#16142b', paper: '#ffffff' },
  logo: null,
};

export interface QrPanelProps {
  accent: Accent;
  content: QrContent;
  onContentChange: (content: QrContent) => void;
  look: QrLook;
  onLookChange: (look: QrLook) => void;
  logo: QrLogo | null;
  logoProblem: string | null;
  onPickLogo: (file: File) => void;
  onRemoveLogo: () => void;
  size: PngSize;
  onSizeChange: (size: PngSize) => void;
  onMake: (design: QrDesign) => void;
}

/** Type on one side, watch the code build itself on a sticker on the other. */
export function QrPanel({
  accent,
  content,
  onContentChange,
  look,
  onLookChange,
  logo,
  logoProblem,
  onPickLogo,
  onRemoveLogo,
  size,
  onSizeChange,
  onMake,
}: QrPanelProps) {
  const still = useStillMotion();
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const text = payloadOf(content);
  const level = logo ? 'H' : 'M';
  const grid = useMemo(() => (text ? makeGrid(text, level) : null), [text, level]);
  const design = useMemo(
    () => (grid ? { text, grid, look, logo } : null),
    [text, grid, look, logo],
  );
  const tooLong = !!text && !design;
  const problem =
    contentProblem(content) ??
    (tooLong
      ? logo
        ? 'This is more than a code with a logo can hold. Shorten it or remove the logo.'
        : 'This is more than a QR code can hold. Shorten it a little.'
      : null);
  const scan = useScanCheck(problem ? null : design);

  const started = !!text;
  useEffect(() => {
    if (started && !still) prefetchHelpers3D();
  }, [started, still]);

  return (
    <section
      ref={setRoot}
      aria-label="Your QR code"
      className="mt-12 rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:mt-16 sm:p-7"
    >
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,18.5rem)]">
        <ContentFields
          content={content}
          onChange={onContentChange}
          problem={problem}
          accent={accent}
        />

        <div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
          <div className="mx-auto max-w-xs md:sticky md:top-24">
            <Sticker paper={design ? look.paper : '#ffffff'} accent={accent} empty={!design}>
              {design ? (
                <QrPreview design={design} label={`QR code for your ${KIND_WORD[content.kind]}`} />
              ) : SAMPLE ? (
                <Ghost design={SAMPLE} />
              ) : null}
            </Sticker>
            <ScanLine state={!design || problem ? 'unknown' : scan} accent={accent} />
            {design && !problem ? (
              <p className="mt-1 text-center text-sm text-muted">
                Print it at least {printCm(design.grid.size)} cm wide.
              </p>
            ) : null}
          </div>
        </div>

        <LookFields
          look={look}
          onLookChange={onLookChange}
          logo={logo}
          logoProblem={logoProblem}
          onPickLogo={onPickLogo}
          onRemoveLogo={onRemoveLogo}
          size={size}
          onSizeChange={onSizeChange}
          accent={accent}
        />
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">
          {problem
            ? 'One thing to fix above first.'
            : design
              ? 'You get a PNG and an SVG.'
              : content.kind === 'wifi'
                ? 'Type the network name to start.'
                : `Type your ${KIND_WORD[content.kind]} to start.`}
        </p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          disabled={!design || !!problem}
          onClick={() => design && onMake(design)}
          className="shrink-0"
        >
          Make QR code
        </Button>
      </div>
      <ActionDock root={root} accent={accent} />
    </section>
  );
}

/** A sticker with one corner peeling, so the code looks like a thing you can stick up. */
function Sticker({
  paper,
  accent,
  empty,
  children,
}: {
  paper: string;
  accent: Accent;
  empty: boolean;
  children: ReactNode;
}) {
  const still = useStillMotion();
  return (
    <div
      className="rounded-[1.25rem] border border-line px-5 py-6"
      style={{
        background: `radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--${accent}) 20%, transparent), transparent 72%)`,
      }}
    >
      <motion.div
        // A filter, not a box shadow, so the shade follows the cut corner.
        className="drop-shadow-[0_10px_18px_rgb(10_6_30/0.28)]"
        initial={false}
        animate={still || !empty ? { rotate: 0, scale: 1 } : { rotate: -3, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 260, damping: 16 }}
        data-empty={empty}
      >
        <div
          className="relative overflow-hidden rounded-2xl"
          style={{
            background: paper,
            // The corner that peels sits in the empty edge, clear of every module.
            clipPath:
              'polygon(0 0, 100% 0, 100% calc(100% - 1.4rem), calc(100% - 1.4rem) 100%, 0 100%)',
          }}
        >
          {children}
          <span
            aria-hidden="true"
            className="absolute right-0 bottom-0 size-[1.4rem] rounded-tl-lg"
            style={{
              background: `linear-gradient(135deg, color-mix(in srgb, ${paper} 90%, #1b1033), color-mix(in srgb, ${paper} 62%, #1b1033) 50%)`,
            }}
          />
        </div>
      </motion.div>
    </div>
  );
}

/** A faint sample, so the empty sticker shows what is coming. */
function Ghost({ design }: { design: QrDesign }) {
  return (
    <div className="relative">
      <div className="opacity-[0.12]">
        <QrPreview design={design} />
      </div>
      <p className="absolute inset-0 grid place-items-center px-10 text-center font-display text-lg leading-snug font-bold text-balance text-[#16142b]">
        Your code builds itself here as you type
      </p>
    </div>
  );
}

const SCAN_WORDS: Record<ScanState, string> = {
  waiting: 'Test scanning',
  scans: 'Test scan passed',
  fails: 'Our test scan could not read this. Try darker colours, another shape or no logo.',
  unknown: '',
};

function ScanLine({ state, accent }: { state: ScanState; accent: Accent }) {
  const still = useStillMotion();
  return (
    <div
      role="status"
      data-scan={state}
      className={`flex items-center justify-center gap-2 text-center text-sm font-semibold ${state === 'unknown' ? '' : 'mt-4 min-h-6'}`}
    >
      {state === 'scans' ? (
        <motion.span
          aria-hidden="true"
          initial={still ? false : { scale: 0.3 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 16 }}
          className="grid size-5 place-items-center rounded-full text-on-accent"
          style={{ background: `var(--${accent})` }}
        >
          <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor">
            <path
              d="M2.5 6.2 5 8.7l4.5-5"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </motion.span>
      ) : null}
      <span
        // Only the answer is worth hearing, not every scan that starts.
        aria-hidden={state === 'waiting'}
        className={state === 'fails' ? 'text-coral' : state === 'waiting' ? 'text-muted' : ''}
      >
        {SCAN_WORDS[state]}
      </span>
    </div>
  );
}
