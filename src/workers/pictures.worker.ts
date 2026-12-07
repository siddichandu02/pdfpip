/// <reference lib="webworker" />
/*
 * Worker for the Extract images tool: lists the pictures inside a PDF with
 * small previews, or pulls the chosen ones out, with lib/pdf/extract-images.
 * It runs off the main thread so the page stays smooth on big files, and
 * nothing it reads ever leaves the device. The messages it takes and sends
 * back (progress through the real stages, the result, or an error) are typed
 * in pictures-protocol.ts.
 */
import { ExtractError, extractImages, scanImages } from '../lib/pdf/extract-images';
import { packShots } from '../lib/pdf/pack-images';
import { picturesZipName } from '../lib/pdf/picture-names';
import type { ExtractReply, PicturesWorkerRequest, ScanReply } from './pictures-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: ScanReply | ExtractReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

const FAILED = 'Something went wrong while looking for pictures. Try again.';

self.onmessage = async (event: MessageEvent<PicturesWorkerRequest>) => {
  const request = event.data;
  const { file } = request;
  try {
    const bytes = await file.arrayBuffer();
    if (request.op === 'scan') {
      const result = await scanImages(file.name, bytes, (progress) =>
        post({ type: 'progress', stage: 'reading', progress }),
      );
      // Previews may share a buffer with the PDF, so they are copied, not moved.
      post({ type: 'done', ...result });
      return;
    }
    const pictures = await extractImages({ name: file.name, bytes, keys: request.keys }, (p) =>
      post({ type: 'progress', ...p }),
    );
    const packed = await packShots(pictures, picturesZipName(file.name), (p) =>
      post({ type: 'progress', ...p }),
    );
    post({ type: 'done', ...packed }, [packed.bytes.buffer as ArrayBuffer]);
  } catch (err) {
    post({
      type: 'error',
      message: err instanceof ExtractError ? err.message : unexpectedMessage(err, FAILED),
      fileName: file.name,
    });
  }
};
