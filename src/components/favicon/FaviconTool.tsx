import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { isHeic } from '../../lib/image/convert-names';
import {
  headTags,
  iconsZipName,
  isHexColor,
  SHARP_MIN,
  sharpEdge,
  siteNameFrom,
  type IconLook,
  type SiteInfo,
} from '../../lib/image/favicon';
import { prefetchHeic } from '../../lib/image/heic';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useIconsJob } from '../../workers/useIconsJob';
import { useCopy } from '../colors/useCopy';
import { ToolWorkbench } from '../drop/ToolWorkbench';
import { useFileQueue } from '../drop/useFileQueue';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { useObjectUrl } from '../result/useObjectUrl';
import { useShot } from '../shot/useShot';
import { type WaitStep } from '../wait/progress';
import { RayScene } from '../wait/scenes/RayScene';
import { useStory } from '../wait/useStory';
import { useThumbnails } from '../wait/useThumbnails';
import { WaitStage } from '../wait/WaitStage';
import { FIRST_LOOK } from './iconLook';
import { IconPanel } from './IconPanel';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

const FIRST_THEME = '#ffffff';

/** Favicon and app icon generator: one picture in, every icon size a site needs out. */
export function FaviconTool({ tool }: { tool: ToolInfo }) {
  const { t, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`favicon.${id}`) })),
    // t changes with the language; the steps only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const queue = useFileQueue(tool.id);
  const file = queue.items[0]?.file;
  const opened = useShot(file);
  const { job: work, clock, start, reset } = useIconsJob(undefined, Boolean(file));
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  const thumbs = useThumbnails(job.status === 'running' && file ? [file] : [], 1);

  const [look, setLook] = useState<IconLook>(FIRST_LOOK);
  const [site, setSite] = useState<SiteInfo>(() => ({
    name: t('favicon.mySite'),
    themeColor: FIRST_THEME,
  }));
  // Each new picture names the site after its file, which is usually close.
  const [seen, setSeen] = useState<File | null>(null);
  if (file && seen !== file) {
    setSeen(file);
    setSite((s) => ({ ...s, name: siteNameFrom(file.name, t('favicon.mySite')) }));
  }
  const pic = opened.status === 'open' ? opened.shot : null;
  const edge = pic ? sharpEdge(pic.width, pic.height, look.fit) : SHARP_MIN;
  const soft = edge < SHARP_MIN ? t('favicon.soft', { edge, min: SHARP_MIN }) : null;

  const heic = file ? isHeic(file) : false;
  useEffect(() => {
    if (heic) prefetchHeic();
  }, [heic]);

  const run = () => {
    if (!file || !isHexColor(site.themeColor)) return;
    // An empty name still needs one in the manifest, in the visitor's language.
    const named = site.name.trim() ? site : { ...site, name: t('favicon.mySite') };
    void start([file], { look, site: named, name: iconsZipName(file.name) });
  };
  const startOver = () => {
    reset();
    queue.clear();
  };

  const move = still
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 18, scale: 0.98 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -10, scale: 0.98 },
      };

  const top = useRef<HTMLDivElement>(null);
  const busy = job.status !== 'idle';
  useEffect(() => {
    const el = top.current;
    if (!busy || !el || el.getBoundingClientRect().top >= 0) return;
    el.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }, [busy, still]);

  return (
    <div ref={top} className="scroll-mt-24">
      <AnimatePresence mode="wait" initial={false}>
        {job.status === 'idle' ? (
          <motion.div key="files" {...move} transition={{ duration: 0.22 }}>
            <ToolWorkbench
              tool={tool}
              queue={queue}
              footer={
                pic ? (
                  <IconPanel
                    pic={pic}
                    look={look}
                    site={site}
                    accent={tool.accent}
                    soft={soft}
                    onLook={(patch) => setLook((l) => ({ ...l, ...patch }))}
                    onSite={(patch) => setSite((s) => ({ ...s, ...patch }))}
                    onReset={() => {
                      setLook(FIRST_LOOK);
                      setSite({
                        name: file
                          ? siteNameFrom(file.name, t('favicon.mySite'))
                          : t('favicon.mySite'),
                        themeColor: FIRST_THEME,
                      });
                    }}
                    onRun={run}
                  />
                ) : opened.status === 'failed' ? (
                  <p role="alert" className="font-semibold">
                    {t('favicon.cantOpen', { name: opened.file.name })}
                  </p>
                ) : opened.status === 'opening' ? (
                  <p role="status" className="text-muted">
                    {t('favicon.opening')}
                  </p>
                ) : null
              }
            />
          </motion.div>
        ) : (
          <motion.div
            key={job.status}
            {...move}
            transition={{ duration: 0.22 }}
            className="mt-12 max-w-xl sm:mt-16"
          >
            {job.status === 'running' ? (
              <WaitStage
                title={t('favicon.title', { name: file?.name ?? '' })}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <RayScene accent={tool.accent} progress={story.progress} photo={thumbs[0]} />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={t('favicon.ready')}
                fileName={job.name}
                blob={job.blob}
                details={t('favicon.details', {
                  count: job.files.length,
                  names: job.files.join(', '),
                })}
                extra={<Result preview={job.preview} site={site} />}
                downloadLabel={t('favicon.download')}
                actions={[
                  { label: t('favicon.change'), onClick: reset },
                  { label: t('favicon.again'), onClick: startOver },
                ]}
              />
            ) : (
              <ErrorCard
                title={t('favicon.failed')}
                message={job.message}
                fileName={job.fileName}
                reason={job.reason}
                onRetry={run}
                onBack={reset}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The big icon, plus the tags to paste into the page, with a copy button. */
function Result({ preview, site }: { preview: Blob; site: SiteInfo }) {
  const { t } = useI18n();
  const url = useObjectUrl(preview);
  const copier = useCopy();
  const tags = headTags(site);
  return (
    <div className="mt-6 text-left">
      {url ? (
        <img
          src={url}
          alt={t('favicon.bigIcon')}
          width={512}
          height={512}
          className="shot-checker mx-auto size-28 rounded-md"
        />
      ) : null}
      <div className="mt-5 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">{t('favicon.pasteHead')}</p>
        <button
          type="button"
          onClick={() => void copier.copy(tags, 'tags', t('favicon.theTags'))}
          className="rounded-xl border border-line bg-canvas/60 px-3.5 py-2 text-sm font-semibold transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sky)] active:scale-95"
        >
          {copier.copied === 'tags' ? t('favicon.copied') : t('favicon.copyTags')}
        </button>
      </div>
      <pre
        className="mt-2 max-h-48 overflow-auto rounded-2xl border border-line bg-[#0b0b1a] p-4 text-[12px] leading-relaxed text-[#e9e7ff]"
        tabIndex={0}
        aria-label={t('favicon.tagsLabel')}
        data-testid="icon-tags"
      >
        <code>{tags}</code>
      </pre>
      <p className="sr-only" role="status">
        {copier.message}
      </p>
    </div>
  );
}
