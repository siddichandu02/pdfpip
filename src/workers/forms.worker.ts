/// <reference lib="webworker" />
import { FormError, fillForm, scanForm } from '../lib/pdf/fill-form';
import { unexpectedMessage } from './fail';
import type { FillFormReply, FormsWorkerRequest, ScanFormReply } from './forms-protocol';

const post = (msg: ScanFormReply | FillFormReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

const SCAN_FAILED = 'Something went wrong while reading the form. Try again.';
const SAVE_FAILED = 'Something went wrong while filling the form. Try again.';

self.onmessage = async (event: MessageEvent<FormsWorkerRequest>) => {
  const request = event.data;
  const { file } = request;
  try {
    const bytes = await file.arrayBuffer();
    if (request.op === 'scan') {
      post({ type: 'done', ...(await scanForm(file.name, bytes)) });
      return;
    }
    const { changes, flatten } = request;
    const result = await fillForm({ name: file.name, bytes, changes, flatten }, (p) =>
      post({ type: 'progress', ...p }),
    );
    post({ type: 'done', ...result }, [result.bytes.buffer as ArrayBuffer]);
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof FormError
          ? err.message
          : unexpectedMessage(err, request.op === 'scan' ? SCAN_FAILED : SAVE_FAILED),
      fileName: file.name,
    });
  }
};
