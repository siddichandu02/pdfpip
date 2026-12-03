import { useState } from 'react';
import { photoMarkReady } from '../../lib/image/photo-mark';
import type { QueuedFile } from '../drop/useFileQueue';
import { formatBytes } from '../drop/validate';
import { Button } from '../ui';
import { RollerIcon } from '../watermark/WatermarkPanel';
import type { CanvasArt } from './markArt';
import { MarkFields, type MarkFieldsProps } from './MarkFields';
import { PhotoStage } from './PhotoStage';
import { ProofSheet } from './ProofSheet';

const photosWord = (n: number) => `${n} ${n === 1 ? 'photo' : 'photos'}`;

/** The mark's settings next to a live photo, with the whole batch on a strip below. */
export function ImageMarkPanel({
  items,
  art,
  onSave,
  ...fields
}: MarkFieldsProps & {
  items: readonly QueuedFile[];
  art: CanvasArt | null;
  onSave: () => void;
}) {
  const { mark, onChange, accent, logo } = fields;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const picked = items.find((i) => i.id === pickedId) ?? items[0];
  if (!picked) return null;
  const many = items.length > 1;
  const total = items.reduce((n, i) => n + i.file.size, 0);

  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-soft backdrop-blur-xl sm:p-7">
      <h2 className="font-display text-xl font-bold tracking-tight">Your watermark</h2>
      <p className="mt-1 text-sm text-muted">
        {many
          ? `All ${photosWord(items.length)} get it, sized to fit each one.`
          : 'Saved at the full size of your photo.'}
      </p>

      <div className="mt-6 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:gap-10">
        {/* On phones the photo alone stays in view while the settings scroll under it. */}
        <div className="contents lg:block lg:min-w-0">
          <div className="contents lg:sticky lg:top-24 lg:block">
            <div className="sticky top-16 z-10 -mx-5 -my-3 bg-canvas-raised px-5 py-3 [--stage:34svh] sm:-mx-7 sm:px-7 lg:static lg:m-0 lg:bg-transparent lg:p-0 lg:[--stage:30rem]">
              <PhotoStage
                file={picked.file}
                mark={mark}
                art={art}
                accent={accent}
                onMove={(spot) => onChange({ ...mark, spot })}
              />
            </div>
            {many ? (
              <ProofSheet
                items={items}
                picked={picked.id}
                mark={mark}
                art={art}
                accent={accent}
                onPick={setPickedId}
              />
            ) : null}
          </div>
        </div>
        <MarkFields {...fields} />
      </div>

      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted">
          {many
            ? `${formatBytes(total)} in total. You get the copies in one ZIP.`
            : 'You get a watermarked copy. Your photo stays as it is.'}
        </p>
        <Button
          variant="accent"
          accent={accent}
          size="lg"
          data-main-action
          onClick={onSave}
          disabled={!art || !photoMarkReady(mark, Boolean(logo))}
          className="shrink-0"
          icon={<RollerIcon />}
        >
          {many ? `Watermark ${photosWord(items.length)}` : 'Watermark photo'}
        </Button>
      </div>
    </div>
  );
}
