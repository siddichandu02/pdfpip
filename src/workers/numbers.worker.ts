/// <reference lib="webworker" />
/*
 * Worker for the Page numbers tool: writes the numbers onto each page with
 * lib/pdf/page-numbers. It runs off the main thread so the page stays smooth
 * on big files, and nothing it reads ever leaves the device. The messages it
 * takes and sends back (progress through the real stages, the result, or an
 * error) are typed in numbers-protocol.ts.
 */
import { NumberError, numberPdf } from '../lib/pdf/page-numbers';
import type { NumbersReply, NumbersWorkerRequest } from './numbers-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: NumbersReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<NumbersWorkerRequest>) => {
  const { file, options } = event.data;
  try {
    const result = await numberPdf(
      { name: file.name, bytes: await file.arrayBuffer(), options },
      (p) => post({ type: 'progress', ...p }),
    );
    post({ type: 'done', ...result }, [result.bytes.buffer]);
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof NumberError
          ? err.message
          : unexpectedMessage(err, 'Something went wrong while numbering your pages. Try again.'),
      fileName: file.name,
    });
  }
};
