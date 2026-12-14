import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { EMPTY_CONTENT, payloadOf, qrName, type QrContent } from '../../lib/qr/content';
import type { QrLook } from '../../lib/qr/picture';
import type { ToolInfo } from '../../tools';
import { useStillMotion } from '../../useStillMotion';
import { useQrJob } from '../../workers/useQrJob';
import { formatBytes } from '../drop/validate';
import { DoneCard } from '../result/DoneCard';
import { ErrorCard } from '../result/ErrorCard';
import { useObjectUrl } from '../result/useObjectUrl';
import type { WaitStep } from '../wait/progress';
import { BlocksScene } from '../wait/scenes/BlocksScene';
import { prefetchPip3D } from '../wait/scenes/pilots/usePip3D';
import { useStory } from '../wait/useStory';
import { WaitStage } from '../wait/WaitStage';
import type { PngSize, QrDesign } from './drawQr';
import { loadLogo, type QrLogo } from './logo';
import { QrPanel } from './QrPanel';

const STEP_IDS = ['reading', 'working', 'packing'] as const;

const FIRST_LOOK: QrLook = { shape: 'soft', ink: '#16142b', paper: '#ffffff' };

/** QR code maker: nothing to open, just words in and a picture out. */
export function QrTool({
  tool,
  readLogo = loadLogo,
}: {
  tool: ToolInfo;
  readLogo?: typeof loadLogo;
}) {
  const { t, locale } = useI18n();
  const steps: readonly WaitStep[] = useMemo(
    () => STEP_IDS.map((id) => ({ id, label: t(`qr.${id}`) })),
    // `t` changes with the language, which `locale` already tracks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const [content, setContent] = useState<QrContent>(EMPTY_CONTENT);
  const [look, setLook] = useState<QrLook>(FIRST_LOOK);
  const [logo, setLogo] = useState<QrLogo | null>(null);
  const [logoProblem, setLogoProblem] = useState<string | null>(null);
  const [size, setSize] = useState<PngSize>(1024);
  const [made, setMade] = useState<{ design: QrDesign; name: string } | null>(null);

  const hasWords = payloadOf(content) !== '';
  const { job: work, clock, start, reset } = useQrJob(undefined, hasWords);
  const story = useStory(work, clock, steps);
  const job = story.job;
  const still = useStillMotion();
  // Fetch the 3D story's chunk once there is something to make, so it is ready when it plays.
  useEffect(() => {
    if (hasWords && !still) prefetchPip3D();
  }, [hasWords, still]);

  // A slow logo must not replace one picked after it.
  const picks = useRef(0);
  const pickLogo = async (file: File) => {
    const mine = ++picks.current;
    try {
      const next = await readLogo(file);
      if (picks.current !== mine) return;
      setLogo(next);
      setLogoProblem(null);
    } catch {
      if (picks.current === mine) setLogoProblem(t('qr.logoFailed', { name: file.name }));
    }
  };
  const removeLogo = () => {
    picks.current += 1;
    setLogo(null);
    setLogoProblem(null);
  };

  const make = (design: QrDesign) => {
    const name = qrName(content);
    setMade({ design, name });
    void start(design, size, name);
  };
  const startOver = () => {
    reset();
    setContent({ ...EMPTY_CONTENT, kind: content.kind });
  };

  const swap = still
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 18, scale: 0.98 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -10, scale: 0.98 },
      };
  const transition = { duration: 0.22 };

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
          <motion.div
            key="design"
            // Opacity only: a moved parent would stop the sticker from staying in view.
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition}
          >
            <QrPanel
              accent={tool.accent}
              content={content}
              onContentChange={setContent}
              look={look}
              onLookChange={setLook}
              logo={logo}
              logoProblem={logoProblem}
              onPickLogo={(f) => void pickLogo(f)}
              onRemoveLogo={removeLogo}
              size={size}
              onSizeChange={setSize}
              onMake={make}
            />
          </motion.div>
        ) : (
          <motion.div
            key={job.status}
            {...swap}
            transition={transition}
            className="mt-12 max-w-xl sm:mt-16"
          >
            {job.status === 'running' ? (
              <WaitStage
                title={t('qr.title')}
                steps={steps}
                current={job.stage}
                progress={job.progress}
                accent={tool.accent}
                onSkip={story.skip}
                canSkip={story.canSkip}
                scene={
                  <BlocksScene
                    accent={tool.accent}
                    progress={story.progress}
                    grid={made?.design.grid}
                    ink={made?.design.look.ink}
                    paper={made?.design.look.paper}
                    logo={made?.design.logo?.dataUrl}
                  />
                }
              />
            ) : job.status === 'done' ? (
              <DoneCard
                accent={tool.accent}
                title={t('qr.ready')}
                fileName={job.name}
                blob={job.blob}
                details={
                  job.scans
                    ? t('qr.details', { px: size, size: formatBytes(job.blob.size) })
                    : t('qr.noScan')
                }
                downloadLabel={t('qr.download')}
                extra={<Result png={job.blob} svg={job.svg} svgName={job.svgName} />}
                actions={[
                  { label: t('qr.again'), onClick: startOver },
                  { label: t('qr.change'), onClick: reset },
                ]}
              />
            ) : (
              <ErrorCard
                reason={job.reason}
                title={t('qr.failed')}
                message={job.message}
                onRetry={() => made && void start(made.design, size, made.name)}
                onBack={reset}
                backLabel={t('qr.back')}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The finished code, big enough to scan off the screen, and its print version. */
function Result({ png, svg, svgName }: { png: Blob; svg: Blob; svgName: string }) {
  const { t } = useI18n();
  const picture = useObjectUrl(png);
  const vector = useObjectUrl(svg);
  return (
    <div className="mt-6 flex flex-col items-center gap-4">
      {picture ? (
        <img
          src={picture}
          alt={t('qr.yourCode')}
          className="size-44 rounded-xl shadow-soft ring-1 ring-line"
        />
      ) : null}
      <a
        href={vector ?? undefined}
        download={svgName}
        className="tap rounded-lg text-sm font-semibold underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-current"
      >
        {t('qr.svg')}
      </a>
    </div>
  );
}
