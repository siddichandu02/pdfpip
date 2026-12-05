import { useEffect, useRef, type CSSProperties } from 'react';
import { layoutIcon, paintIcon, type IconLook, type IconVariant } from '../../lib/image/favicon';
import type { OpenedShot } from '../shot/useShot';

const make = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

/**
 * One icon, painted at its real pixel size with the same code the saved file
 * uses, then shown at `shown` CSS pixels. Small icons blown up keep their
 * square pixels so you can judge how crisp they really are.
 */
export function IconCanvas({
  pic,
  look,
  size,
  variant = 'plain',
  shown = size,
  label,
  className = '',
  style,
}: {
  pic: OpenedShot;
  look: IconLook;
  size: number;
  variant?: IconVariant;
  shown?: number;
  /** Leave out for icons that only decorate a bigger picture. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    paintIcon(
      ctx,
      layoutIcon(pic.canvas.width, pic.canvas.height, size, look, variant),
      pic.canvas,
      make,
    );
  }, [pic, look, size, variant]);
  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      className={`block shrink-0 ${className}`}
      style={{
        width: shown,
        height: shown,
        imageRendering: shown >= size * 2 ? 'pixelated' : 'auto',
        ...style,
      }}
    />
  );
}
