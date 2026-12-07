/// <reference lib="webworker" />
/*
 * Worker for the PDF to images tool: packs the pages, already drawn as
 * pictures by the page, into one file or a ZIP with lib/pdf/pack-images. It
 * runs off the main thread so the page stays smooth on big files, and
 * nothing it reads ever leaves the device. The messages it takes and sends
 * back (progress through the real stages, the result, or an error) are typed
 * in shots-protocol.ts.
 */
import { packShots } from '../lib/pdf/pack-images';
import type { ShotsReply, ShotsWorkerRequest } from './shots-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: ShotsReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<ShotsWorkerRequest>) => {
  const { shots, zipName } = event.data;
  try {
    const result = await packShots(shots, zipName, (p) => post({ type: 'progress', ...p }));
    post({ type: 'done', ...result }, [result.bytes.buffer]);
  } catch (err) {
    post({
      type: 'error',
      message: unexpectedMessage(
        err,
        'Something went wrong while packing your pictures. Try again.',
      ),
    });
  }
};
