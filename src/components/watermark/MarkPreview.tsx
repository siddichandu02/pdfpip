import { motion } from 'framer-motion';
import { useI18n } from '../../i18n';
import type { PdfPages } from '../drop/preview';
import {
  markCss,
  markPlacements,
  markSize,
  type MarkOptions,
} from '../../lib/pdf/watermark-layout';
import { useStillMotion } from '../../useStillMotion';
import { usePageImage, usePageSize } from '../pages/pageView';
import type { Accent } from '../ui/accent';
import type { MarkPicture } from './markPicture';
import { MARK_FONT, boldTextWidth } from './markMeasure';

/** The marks drawn as SVG over a page shown `width` x `height` points. */
export function MarkLayer({
  options,
  picture,
  width,
  height,
}: {
  options: MarkOptions;
  picture: MarkPicture | null;
  width: number;
  height: number;
}) {
  const isText = options.kind === 'text';
  const text = options.text.trim() ? options.text : '';
  if ((isText && !text) || (!isText && !picture)) return null;
  const size = markSize(options, width, {
    textWidth: isText ? boldTextWidth(text) : undefined,
    aspect: picture?.aspect,
  });
  const spots = markPlacements(options, width, height, size);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 size-full"
      aria-hidden="true"
      data-testid="mark-layer"
      data-count={spots.length}
    >
      <g opacity={options.opacity}>
        {spots.map((s, i) => (
          <g key={i} transform={`translate(${s.x} ${height - s.y}) rotate(${-options.angle})`}>
            {isText ? (
              <text
                x={0}
                y={0}
                fontFamily={MARK_FONT}
                fontWeight={700}
                fontSize={size.fontSize}
                fill={markCss(options.color)}
                textLength={size.width}
                lengthAdjust="spacingAndGlyphs"
              >
                {text}
              </text>
            ) : picture ? (
              <image
                href={picture.url}
                x={0}
                y={-size.height}
                width={size.width}
                height={size.height}
                preserveAspectRatio="none"
              />
            ) : null}
          </g>
        ))}
      </g>
    </svg>
  );
}

/**
 * One big page with the watermark laid over it exactly as it will be saved.
 * Changing the words, colour, picture or layout rolls the new mark on from
 * left to right, like fresh paint.
 */
export function MarkPreview({
  pages,
  page,
  options,
  picture,
  accent,
}: {
  pages: PdfPages;
  /** 1-based page to show. */
  page: number;
  options: MarkOptions;
  picture: MarkPicture | null;
  accent: Accent;
}) {
  const still = useStillMotion();
  const { t } = useI18n();
  const size = usePageSize(pages, page);
  const url = usePageImage(pages, page, 520);
  const paintKey = `${page}|${options.kind}|${options.text}|${options.color}|${options.layout}|${picture?.url ?? ''}`;
  const empty = options.kind === 'text' ? !options.text.trim() : !picture;

  return (
    <div className="flex justify-center">
      <div
        data-testid="mark-preview"
        className="relative w-full max-w-[22rem] overflow-hidden rounded-md bg-white shadow-[0_1px_2px_rgba(20,16,42,0.2),0_18px_40px_-18px_rgba(20,16,42,0.55)] ring-1 ring-black/10"
        style={{ aspectRatio: `${size.width} / ${size.height}` }}
      >
        {url ? (
          <img src={url} alt="" className="size-full object-contain" draggable={false} />
        ) : (
          <div className="size-full animate-pulse bg-black/5" />
        )}
        <motion.div
          key={paintKey}
          className="absolute inset-0"
          initial={still ? { opacity: 0 } : { clipPath: 'inset(0 100% 0 0)' }}
          animate={still ? { opacity: 1 } : { clipPath: 'inset(0 0% 0 0)' }}
          transition={still ? { duration: 0.15 } : { duration: 0.5, ease: [0.3, 0.7, 0.2, 1] }}
        >
          <MarkLayer options={options} picture={picture} width={size.width} height={size.height} />
        </motion.div>
        {still || empty ? null : (
          <motion.span
            key={`roller-${paintKey}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-2 rounded-full"
            style={{
              background: `var(--${accent})`,
              boxShadow: `0 0 18px 4px color-mix(in srgb, var(--${accent}) 55%, transparent)`,
            }}
            initial={{ left: '0%', opacity: 0.9 }}
            animate={{ left: '100%', opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.3, 0.7, 0.2, 1] }}
          />
        )}
        {empty ? (
          <span className="absolute inset-x-0 bottom-[6%] mx-auto w-fit rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white">
            {t(options.kind === 'text' ? 'watermark.seeWords' : 'watermark.seePicture')}
          </span>
        ) : null}
      </div>
    </div>
  );
}
