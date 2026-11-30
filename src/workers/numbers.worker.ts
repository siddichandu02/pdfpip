/// <reference lib="webworker" />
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
