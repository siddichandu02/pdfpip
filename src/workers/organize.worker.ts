/// <reference lib="webworker" />
import { OrganizeError, organizePdf, type OrganizeSource } from '../lib/pdf/organize';
import type { OrganizeReply, OrganizeWorkerRequest } from './organize-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: OrganizeReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<OrganizeWorkerRequest>) => {
  const { files, slots } = event.data;
  try {
    const sources: OrganizeSource[] = [];
    for (const file of files) sources.push({ name: file.name, bytes: await file.arrayBuffer() });
    const result = await organizePdf({ sources, slots }, (p) => post({ type: 'progress', ...p }));
    post({ type: 'done', ...result }, [result.bytes.buffer]);
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof OrganizeError
          ? err.message
          : unexpectedMessage(err, 'Something went wrong while saving your pages. Try again.'),
      fileName: err instanceof OrganizeError ? err.fileName : undefined,
    });
  }
};
