/// <reference lib="webworker" />
/*
 * Worker for the Merge PDF tool: joins the PDFs in order with lib/pdf/merge.
 * It runs off the main thread so the page stays smooth on big files, and
 * nothing it reads ever leaves the device. The messages it takes and sends
 * back (progress through the real stages, the result, or an error) are typed
 * in merge-protocol.ts.
 */
import { MergeError, mergePdfs, type MergeSource } from '../lib/pdf/merge';
import type { MergeReply, MergeRequest } from './merge-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: MergeReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<MergeRequest>) => {
  const { files } = event.data;
  try {
    // Each file is read only when its turn comes, so they are never all in memory at once.
    const sources: MergeSource[] = files.map((file) => ({
      name: file.name,
      bytes: () => file.arrayBuffer(),
    }));
    const { bytes, pages } = await mergePdfs(sources, (p) => post({ type: 'progress', ...p }));
    post({ type: 'done', bytes, pages }, [bytes.buffer]);
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof MergeError
          ? err.message
          : unexpectedMessage(err, 'Something went wrong while merging. Try again.'),
      fileName: err instanceof MergeError ? err.fileName : undefined,
    });
  }
};
