/// <reference lib="webworker" />
/*
 * Worker for the Screenshot beautifier tool: lays out and paints the framed
 * screenshot on an OffscreenCanvas (lib/image/beautify) and encodes it in
 * the chosen type. It runs off the main thread so the page stays smooth on
 * big files, and nothing it reads ever leaves the device. The messages it
 * takes and sends back (progress through the real stages, the result, or an
 * error) are typed in beautify-protocol.ts.
 */
import { layoutShot, paintShot, shotPixels } from '../lib/image/beautify';
import { canvasAreaFor, fitCanvas } from '../lib/image/canvas-limit';
import type { BeautifyReply, BeautifyRequest } from './beautify-protocol';
import { unexpectedMessage } from './fail';

const MAX_AREA = canvasAreaFor(self.navigator.userAgent);
const post = (msg: BeautifyReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

const makeCtx = (w: number, h: number) => new OffscreenCanvas(w, h).getContext('2d');

self.onmessage = async (event: MessageEvent<BeautifyRequest>) => {
  const { files, settings, undecoded = [] } = event.data;
  const file = files[0];
  const { look, type, name } = settings;
  let opening: string | undefined = file?.name;
  try {
    if (!file || undecoded.includes(0)) throw new Error('not decoded');
    post({ type: 'progress', stage: 'reading', progress: 0.1 });
    const shot = await createImageBitmap(file, { imageOrientation: 'from-image' });
    opening = undefined;

    post({ type: 'progress', stage: 'working', progress: 0.35 });
    const layout = layoutShot(shot.width, shot.height, look);
    const asked = shotPixels(layout, settings.scale);
    const { width, height, shrunk } = fitCanvas(asked.width, asked.height, MAX_AREA);
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    if (type === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    const scale = width / layout.width;
    ctx.scale(scale, height / layout.height);
    paintShot(ctx, layout, look, shot, makeCtx, scale);
    shot.close();

    post({ type: 'progress', stage: 'packing', progress: 0.8 });
    const blob = await canvas.convertToBlob({ type, quality: 0.94 });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    post({ type: 'done', bytes, mime: blob.type || type, name, width, height, shrunk }, [
      bytes.buffer,
    ]);
  } catch (err) {
    post({
      type: 'error',
      message: opening
        ? `${opening} could not be opened. Add it again or try another screenshot.`
        : unexpectedMessage(err, 'Something went wrong while framing your screenshot. Try again.'),
      fileName: opening,
    });
  }
};
