/// <reference lib="webworker" />
/*
 * Worker for the PDF details tool: reads or rewrites the PDF's own details
 * (title, author, dates) with lib/pdf/metadata. It runs off the main thread
 * so the page stays smooth on big files, and nothing it reads ever leaves
 * the device. The messages it takes and sends back (progress through the
 * real stages, the result, or an error) are typed in details-protocol.ts.
 */
import { DetailsError, readDetails, writeDetails } from '../lib/pdf/metadata';
import type { DetailsWorkerRequest, ReadDetailsReply, WriteDetailsReply } from './details-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: ReadDetailsReply | WriteDetailsReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

const READ_FAILED = 'Something went wrong while reading the details. Try again.';
const SAVE_FAILED = 'Something went wrong while saving. Try again.';

self.onmessage = async (event: MessageEvent<DetailsWorkerRequest>) => {
  const request = event.data;
  const { file } = request;
  try {
    const bytes = await file.arrayBuffer();
    if (request.op === 'read') {
      post({ type: 'done', ...(await readDetails(file.name, bytes)) });
      return;
    }
    const result = await writeDetails({ name: file.name, bytes, edits: request.edits }, (p) =>
      post({ type: 'progress', ...p }),
    );
    post({ type: 'done', ...result }, [result.bytes.buffer as ArrayBuffer]);
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof DetailsError
          ? err.message
          : unexpectedMessage(err, request.op === 'read' ? READ_FAILED : SAVE_FAILED),
      fileName: file.name,
    });
  }
};
