/// <reference lib="webworker" />
/*
 * Worker for the Rotate PDF tool: turns (or drops) pages with
 * lib/pdf/rotate. It runs off the main thread so the page stays smooth on
 * big files, and nothing it reads ever leaves the device. The messages it
 * takes and sends back (progress through the real stages, the result, or an
 * error) are typed in rotate-protocol.ts.
 */
import { RotateError, rotatePdf } from '../lib/pdf/rotate';
import type { RotateReply, RotateWorkerRequest } from './rotate-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: RotateReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<RotateWorkerRequest>) => {
  const { file, edits } = event.data;
  try {
    const result = await rotatePdf(
      { name: file.name, bytes: await file.arrayBuffer(), edits },
      (p) => post({ type: 'progress', ...p }),
    );
    post({ type: 'done', ...result }, [result.bytes.buffer]);
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof RotateError
          ? err.message
          : unexpectedMessage(err, 'Something went wrong while saving your pages. Try again.'),
      fileName: file.name,
    });
  }
};
