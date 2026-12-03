/// <reference lib="webworker" />
import { markPhotos, MarkPhotosError, type MarkSource } from '../lib/image/mark-photos';
import { paintMark, SAMPLE } from '../lib/image/photo-mark';
import { canvasEncode } from './canvas-encode';
import { unexpectedMessage } from './fail';
import type { MarkPhotosReply, MarkPhotosRequest } from './mark-photos-protocol';

const post = (msg: MarkPhotosReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<MarkPhotosRequest>) => {
  const { files, settings, sizes = [], undecoded = [] } = event.data;
  try {
    const sources: MarkSource[] = [];
    for (const [i, file] of files.entries()) {
      sources.push({
        name: file.name,
        type: file.type,
        bytes: await file.arrayBuffer(),
        size: sizes[i] ?? file.size,
        undecoded: undecoded.includes(i),
      });
    }
    const { mark, art } = settings;
    const drawn = {
      light: await createImageBitmap(art.light),
      dark: art.dark ? await createImageBitmap(art.dark) : null,
    };
    const sample = () =>
      new OffscreenCanvas(SAMPLE, SAMPLE).getContext('2d', { willReadFrequently: true });
    const result = await markPhotos(
      sources,
      (ctx, w, h) => {
        paintMark(ctx, w, h, mark, drawn, sample);
      },
      canvasEncode,
      (p) => post({ type: 'progress', ...p }),
    );
    post({ type: 'done', ...result }, [result.bytes.buffer]);
  } catch (err) {
    const known = err instanceof MarkPhotosError;
    post({
      type: 'error',
      message: known
        ? err.message
        : unexpectedMessage(err, 'Something went wrong while watermarking your photos. Try again.'),
      fileName: known ? err.fileName : undefined,
    });
  }
};
