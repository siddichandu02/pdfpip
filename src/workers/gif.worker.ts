/// <reference lib="webworker" />
/*
 * Worker for the Images to GIF tool: scales each frame, picks a shared
 * colour palette and encodes the animation with gifenc. It runs off the main
 * thread so the page stays smooth on big files, and nothing it reads ever
 * leaves the device. The messages it takes and sends back (progress through
 * the real stages, the result, or an error) are typed in gif-protocol.ts.
 */
import { applyPalette, GIFEncoder, quantize, type Palette } from 'gifenc';
import {
  ditherToPalette,
  frameDelays,
  frameOrder,
  paintFrame,
  playTime,
  repeatFor,
} from '../lib/image/gif';
import { unexpectedMessage } from './fail';
import type { GifReply, GifRequest } from './gif-protocol';

const post = (msg: GifReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<GifRequest>) => {
  const { files, settings, undecoded = [] } = event.data;
  const { look, width, height, name } = settings;
  let opening: string | undefined;
  try {
    post({ type: 'progress', stage: 'reading', progress: 0.04 });
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('no canvas');

    // Each photo is drawn and reduced to 256 colours once, even when bouncing
    // shows it twice. Only the small colour-indexed copy is kept.
    const frames: { index: Uint8Array; palette: Palette }[] = [];
    for (const [i, file] of files.entries()) {
      opening = file.name;
      if (undecoded.includes(i)) throw new Error('not decoded');
      const photo = await createImageBitmap(file, { imageOrientation: 'from-image' });
      opening = undefined;
      paintFrame(ctx, photo, width, height, look);
      photo.close();
      const { data } = ctx.getImageData(0, 0, width, height);
      const palette = quantize(data, 256);
      const index = look.smooth
        ? ditherToPalette(data, width, height, palette)
        : applyPalette(data, palette);
      frames.push({ index, palette });
      post({
        type: 'progress',
        stage: 'working',
        progress: 0.06 + (0.8 * (i + 1)) / files.length,
      });
    }

    post({ type: 'progress', stage: 'packing', progress: 0.9 });
    const order = frameOrder(frames.length, look.bounce);
    const delays = frameDelays(order, look.delay, look.holdLast);
    const gif = GIFEncoder();
    const repeat = repeatFor(look.loop);
    order.forEach((photo, i) => {
      const frame = frames[photo];
      if (!frame) return;
      gif.writeFrame(frame.index, width, height, {
        palette: frame.palette,
        delay: delays[i] ?? look.delay,
        repeat,
      });
    });
    gif.finish();
    const bytes = gif.bytes().slice();
    post(
      {
        type: 'done',
        bytes,
        name,
        width,
        height,
        frames: order.length,
        duration: playTime(delays),
      },
      [bytes.buffer],
    );
  } catch (err) {
    post({
      type: 'error',
      message: opening
        ? `${opening} could not be opened. Take it out or add it again, then try once more.`
        : unexpectedMessage(err, 'Something went wrong while making your GIF. Try again.'),
      fileName: opening,
    });
  }
};
