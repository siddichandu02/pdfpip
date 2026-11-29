/**
 * Photo tools redraw pictures on a canvas inside a worker. Safari added the
 * worker canvas in 16.4 (March 2023); older browsers would just sit there.
 */
export function canRedrawPhotos(scope: object = globalThis): boolean {
  const s = scope as { OffscreenCanvas?: unknown; createImageBitmap?: unknown };
  return typeof s.OffscreenCanvas === 'function' && typeof s.createImageBitmap === 'function';
}

/** True when a worker tried to use a canvas the browser doesn't have. */
export function isMissingCanvas(err: unknown): boolean {
  return err instanceof ReferenceError && /OffscreenCanvas/.test(err.message);
}
