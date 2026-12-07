/// <reference lib="webworker" />
/*
 * Worker for the Split PDF tool: makes each planned file from its pages with
 * lib/pdf/split, zipping them when there are several. It runs off the main
 * thread so the page stays smooth on big files, and nothing it reads ever
 * leaves the device. The messages it takes and sends back (progress through
 * the real stages, the result, or an error) are typed in split-protocol.ts.
 */
import { SplitError, splitPdf } from '../lib/pdf/split';
import type { SplitReply, SplitWorkerRequest } from './split-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: SplitReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<SplitWorkerRequest>) => {
  const { file, files, zipName } = event.data;
  try {
    const { type: mime, ...result } = await splitPdf(
      { name: file.name, bytes: await file.arrayBuffer(), files, zipName },
      (p) => post({ type: 'progress', ...p }),
    );
    post({ type: 'done', mime, ...result }, [result.bytes.buffer]);
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof SplitError
          ? err.message
          : unexpectedMessage(err, 'Something went wrong while splitting. Try again.'),
      fileName: file.name,
    });
  }
};
