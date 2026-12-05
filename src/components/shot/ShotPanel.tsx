import { useMemo } from 'react';
import { layoutShot, shotPixels, type ShotLook } from '../../lib/image/beautify';
import { Button } from '../ui';
import type { Accent } from '../ui/accent';
import { ShotFields } from './ShotFields';
import type { ShotSave } from './shotLook';
import { ShotStage } from './ShotStage';
import type { OpenedShot } from './useShot';

function tinyCopy(shot: OpenedShot) {
  const c = document.createElement('canvas');
  const k = 64 / Math.max(shot.canvas.width, shot.canvas.height);
  c.width = Math.max(1, Math.round(shot.canvas.width * k));
  c.height = Math.max(1, Math.round(shot.canvas.height * k));
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(shot.canvas, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

/** The live preview next to its settings. */
export function ShotPanel({
  shot,
  look,
  save,
  accent,
  onLook,
  onSaveChange,
  onReset,
  onRun,
}: {
  shot: OpenedShot;
  look: ShotLook;
  save: ShotSave;
  accent: Accent;
  onLook: (patch: Partial<ShotLook>) => void;
  onSaveChange: (patch: Partial<ShotSave>) => void;
  onReset: () => void;
  onRun: () => void;
}) {
  const blurUrl = useMemo(() => tinyCopy(shot), [shot]);
  const pixels = shotPixels(layoutShot(shot.width, shot.height, look), save.scale);
  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-xl font-bold tracking-tight">Your framed screenshot</h2>
        <button
          type="button"
          onClick={onReset}
          className="text-sm font-semibold text-muted underline decoration-dotted underline-offset-4 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          Back to the first look
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">
        Pick a frame and a background. The preview is drawn the same way as the saved picture.
      </p>

      <div className="mt-6 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
        {/* On phones the preview stays in view while the settings scroll under it. */}
        <div className="contents lg:block lg:min-w-0">
          <div className="sticky top-16 z-10 -mx-5 -my-3 bg-canvas-raised px-5 py-3 [--stage:36svh] sm:-mx-7 sm:px-7 lg:top-24 lg:m-0 lg:bg-transparent lg:p-0 lg:[--stage:34rem]">
            <ShotStage shot={shot} look={look} />
          </div>
        </div>
        <div className="min-w-0 max-lg:[&_:is(label,input)]:scroll-mt-[calc(36svh+7rem)] max-lg:[&_:is(label,input)]:scroll-mb-28">
          <ShotFields
            look={look}
            save={save}
            aspect={shot.width / shot.height}
            blurUrl={blurUrl}
            pixels={pixels}
            accent={accent}
            onLook={onLook}
            onSave={onSaveChange}
          />
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">Made from the full-size screenshot, on this device.</p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={onRun}
          className="shrink-0"
        >
          Save framed screenshot
        </Button>
      </div>
    </div>
  );
}
