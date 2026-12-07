/// <reference lib="webworker" />
/*
 * Worker for the Collage tool: paints the background and each photo into its
 * frame on an OffscreenCanvas (lib/image/collage), within the browser's
 * canvas size limit, and encodes the result. It runs off the main thread so
 * the page stays smooth on big files, and nothing it reads ever leaves the
 * device. The messages it takes and sends back (progress through the real
 * stages, the result, or an error) are typed in collage-protocol.ts.
 */
import { canvasAreaFor, fitCanvas } from '../lib/image/canvas-limit';
import { COLLAGE_QUALITY, paintFrame, paintGround } from '../lib/image/collage';
import { CENTERED } from '../lib/image/resize-names';
import type { CollageReply, CollageRequest } from './collage-protocol';
import { unexpectedMessage } from './fail';

const MAX_AREA = canvasAreaFor(self.navigator.userAgent);
const post = (msg: CollageReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

const makeCtx = (w: number, h: number) => new OffscreenCanvas(w, h).getContext('2d');

self.onmessage = async (event: MessageEvent<CollageRequest>) => {
  const { files, settings, undecoded = [] } = event.data;
  const { plan, type, name } = settings;
  let opening: string | undefined;
  try {
    post({ type: 'progress', stage: 'reading', progress: 0.05 });
    const { width, height, shrunk } = fitCanvas(settings.width, settings.height, MAX_AREA);
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    const scale = width / plan.width;
    ctx.scale(scale, height / plan.height);

    // One photo at a time, so twelve big ones never sit in memory together.
    for (const [i, file] of files.entries()) {
      const frame = plan.frames[i];
      if (!frame) break;
      opening = file.name;
      if (undecoded.includes(i)) throw new Error('not decoded');
      const photo = await createImageBitmap(file, { imageOrientation: 'from-image' });
      opening = undefined;
      if (i === 0) paintGround(ctx, plan, photo, makeCtx);
      paintFrame(ctx, frame, i, photo, plan.views[i] ?? CENTERED, plan, scale);
      photo.close();
      post({ type: 'progress', stage: 'working', progress: 0.1 + (0.75 * (i + 1)) / files.length });
    }

    post({ type: 'progress', stage: 'packing', progress: 0.9 });
    const blob = await canvas.convertToBlob({ type, quality: COLLAGE_QUALITY });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    post({ type: 'done', bytes, mime: blob.type || type, name, width, height, shrunk }, [
      bytes.buffer,
    ]);
  } catch (err) {
    post({
      type: 'error',
      message: opening
        ? `${opening} could not be opened. Take it out or add it again, then try once more.`
        : unexpectedMessage(err, 'Something went wrong while making your collage. Try again.'),
      fileName: opening,
    });
  }
};
