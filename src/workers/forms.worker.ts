/// <reference lib="webworker" />
/*
 * Worker for the Fill PDF forms tool: finds the PDF's form fields, or writes
 * the answers in and optionally flattens them, with lib/pdf/fill-form. It
 * runs off the main thread so the page stays smooth on big files, and
 * nothing it reads ever leaves the device. The messages it takes and sends
 * back (progress through the real stages, the result, or an error) are typed
 * in forms-protocol.ts.
 */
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
