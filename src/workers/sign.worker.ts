/// <reference lib="webworker" />
/*
 * Worker for the Sign PDF tool: stamps the signature onto the chosen pages
 * with lib/pdf/sign. It runs off the main thread so the page stays smooth on
 * big files, and nothing it reads ever leaves the device. The messages it
 * takes and sends back (progress through the real stages, the result, or an
 * error) are typed in sign-protocol.ts.
 */
import { SignError, signPdf } from '../lib/pdf/sign';
import type { SignReply, SignWorkerRequest } from './sign-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: SignReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<SignWorkerRequest>) => {
  const { file, signature, aspect, place, pages } = event.data;
  try {
    const result = await signPdf(
      {
        name: file.name,
        bytes: await file.arrayBuffer(),
        signature: await signature.arrayBuffer(),
        aspect,
        place,
        pages,
      },
      (p) => post({ type: 'progress', ...p }),
    );
    post({ type: 'done', ...result }, [result.bytes.buffer]);
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof SignError
          ? err.message
          : unexpectedMessage(err, 'Something went wrong while signing your PDF. Try again.'),
      fileName: file.name,
    });
  }
};
