/// <reference lib="webworker" />
/*
 * Worker for the Redact PDF tool: rebuilds each page from its blacked-out
 * picture with lib/pdf/redact, so the hidden text is really gone. It runs
 * off the main thread so the page stays smooth on big files, and nothing it
 * reads ever leaves the device. The messages it takes and sends back
 * (progress through the real stages, the result, or an error) are typed in
 * redact-protocol.ts.
 */
import { RedactError, redactPdf } from '../lib/pdf/redact';
import { unexpectedMessage } from './fail';
import type { RedactReply, RedactWorkerRequest } from './redact-protocol';

const post = (msg: RedactReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<RedactWorkerRequest>) => {
  const { file, pictures, boxes } = event.data;
  try {
    const bytes = await file.arrayBuffer();
    const result = await redactPdf({ name: file.name, bytes, pictures, boxes }, (p) =>
      post({ type: 'progress', ...p }),
    );
    post({ type: 'done', ...result }, [result.bytes.buffer as ArrayBuffer]);
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof RedactError
          ? err.message
          : unexpectedMessage(err, 'Something went wrong while redacting your PDF. Try again.'),
      fileName: file.name,
    });
  }
};
