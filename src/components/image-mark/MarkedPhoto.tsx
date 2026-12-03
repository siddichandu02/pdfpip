import { useEffect, useRef } from 'react';
import { paintMark, SAMPLE, type PhotoMark } from '../../lib/image/photo-mark';
import type { CanvasArt } from './markArt';

let scratch: CanvasRenderingContext2D | null = null;
const sample = () => {
  if (!scratch) {
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE;
    canvas.height = SAMPLE;
    scratch = canvas.getContext('2d', { willReadFrequently: true });
  }
  scratch?.clearRect(0, 0, SAMPLE, SAMPLE);
  return scratch;
};

/** A photo with the mark painted on by the same code that saves it. */
export function MarkedPhoto({
  photo,
  mark,
  art,
  className = '',
}: {
  photo: HTMLCanvasElement;
  mark: PhotoMark;
  art: CanvasArt | null;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.width = photo.width;
    canvas.height = photo.height;
    ctx.drawImage(photo, 0, 0);
    const count = art ? paintMark(ctx, photo.width, photo.height, mark, art, sample) : 0;
    canvas.dataset.count = String(count);
  }, [photo, mark, art]);
  return (
    <canvas
      ref={ref}
      width={photo.width}
      height={photo.height}
      className={className}
      aria-hidden="true"
      data-testid="marked-photo"
    />
  );
}
