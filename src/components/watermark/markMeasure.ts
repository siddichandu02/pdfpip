// Small helpers for the watermark preview and angle dial.

let measurer: CanvasRenderingContext2D | null | undefined;

/**
 * Width of `text` in Helvetica Bold per point of font size. Arial has the
 * same widths, so the browser's own font gives the PDF's answer. Falls back
 * to an average letter width where there is no canvas.
 */
export function boldTextWidth(text: string): number {
  if (measurer === undefined) {
    try {
      measurer = document.createElement('canvas').getContext('2d');
    } catch {
      measurer = null;
    }
  }
  if (measurer) {
    measurer.font = 'bold 100px Helvetica, Arial, sans-serif';
    const w = measurer.measureText(text).width;
    if (w > 0) return w / 100;
  }
  return Math.max(text.length, 1) * 0.62;
}

export const MARK_FONT = 'Helvetica, Arial, sans-serif';

/** Snap to these angles when the pointer comes close. */
const SNAP = [-90, -45, 0, 45, 90];

/** Angle from the dial's middle to a pointer, -90 (down) to 90 (up). */
export function dialAngle(dx: number, dy: number): number {
  if (dx <= 0) return dy < 0 ? 90 : -90;
  const raw = (Math.atan2(-dy, dx) * 180) / Math.PI;
  const near = SNAP.find((s) => Math.abs(s - raw) <= 4);
  return Math.round(near ?? raw);
}
