import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useI18n, useLocalTool } from '../../i18n';
import type { Turn } from '../../lib/ocr/preparePhoto';
import { toolPath } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useDrawableFile } from '../drop/useDrawableFile';
import type { QueuedFile } from '../drop/useFileQueue';
import { useObjectUrl } from '../result/useObjectUrl';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { LanguagePicker } from './LanguagePicker';

/** Stands in for the tool link inside the tip, which is split around it. */
const TOOL = '\u0000';

export interface OcrPanelProps {
  items: readonly QueuedFile[];
  accent: Accent;
  turns: Record<string, Turn>;
  onTurn: (id: string) => void;
  langs: readonly string[];
  onLangsChange: (langs: string[]) => void;
  onRead: () => void;
}

/** Make the photos upright, say which language they are in, then read. */
export function OcrPanel({
  items,
  accent,
  turns,
  onTurn,
  langs,
  onLangsChange,
  onRead,
}: OcrPanelProps) {
  const { t, tn } = useI18n();
  const localTool = useLocalTool();
  const one = items.length === 1;
  const [tipStart = '', tipEnd = ''] = t('ocr.tips', { tool: TOOL }).split(TOOL);
  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <div className={`grid gap-7 ${one ? 'sm:grid-cols-[13rem_1fr] sm:gap-9' : ''}`}>
        <section aria-labelledby="ocr-upright" className="min-w-0">
          <h2 id="ocr-upright" className="font-display text-lg font-bold tracking-tight">
            {one ? t('ocr.uprightOne') : t('ocr.uprightMany')}
          </h2>
          <ul
            className={`mt-3 grid gap-3 ${one ? 'max-w-56' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'}`}
          >
            {items.map((item) => (
              <PhotoTile
                key={item.id}
                file={item.file}
                turn={turns[item.id] ?? 0}
                accent={accent}
                onTurn={() => onTurn(item.id)}
              />
            ))}
          </ul>
        </section>
        <div className="flex min-w-0 flex-col gap-6">
          <LanguagePicker langs={langs} accent={accent} onChange={onLangsChange} />
          <p className="max-w-prose text-sm text-muted">
            {tipStart}
            <Link
              to={toolPath('pdf-to-images')}
              className="font-semibold text-fg underline underline-offset-4"
            >
              {localTool('pdf-to-images')?.name}
            </Link>
            {tipEnd}
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">{one ? t('ocr.keepOne') : t('ocr.keepMany')}</p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={onRead}
          className="shrink-0"
          icon={<ReadIcon />}
        >
          {one ? t('ocr.readOne') : t('ocr.readMany', { photos: tn('ocr.photos', items.length) })}
        </Button>
      </div>
    </div>
  );
}

function PhotoTile({
  file,
  turn,
  accent,
  onTurn,
}: {
  file: File;
  turn: Turn;
  accent: Accent;
  onTurn: () => void;
}) {
  const { t } = useI18n();
  const still = useStillMotion();
  const url = useObjectUrl(useDrawableFile(file));
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onTurn}
        aria-label={t('ocr.turn', { name: file.name })}
        className="group relative grid aspect-square w-full place-items-center overflow-hidden rounded-2xl border border-line bg-canvas/60 transition-colors hover:border-line-strong"
      >
        {url ? (
          <span className="absolute inset-0 grid place-items-center p-[6%]">
            <motion.img
              src={url}
              alt=""
              draggable={false}
              data-turn={turn}
              className="max-h-full max-w-full rounded-md object-contain shadow-soft"
              initial={false}
              animate={{ rotate: turn * 90 }}
              transition={still ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 20 }}
            />
          </span>
        ) : null}
        <span
          aria-hidden="true"
          className="absolute right-2 bottom-2 grid size-10 place-items-center rounded-full border border-line bg-canvas shadow-soft transition-transform duration-200 group-hover:rotate-45 motion-reduce:group-hover:rotate-0"
          style={{ color: `var(--${accent})` }}
        >
          <TurnIcon />
        </span>
      </button>
      <p className="mt-1.5 truncate text-xs text-muted">{file.name}</p>
    </li>
  );
}

function TurnIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15.5 10a5.5 5.5 0 1 1-1.8-4.1M15.8 3v3.4h-3.4" />
    </svg>
  );
}

function ReadIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="m12.8 12.8 4.2 4.2M6.2 10.8 8.5 5.5l2.3 5.3M7 9h3" />
    </svg>
  );
}
