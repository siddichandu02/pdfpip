/// <reference lib="webworker" />
import { packShots } from '../lib/pdf/pack-images';
import type { ShotsReply, ShotsWorkerRequest } from './shots-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: ShotsReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<ShotsWorkerRequest>) => {
  const { shots, zipName } = event.data;
  try {
    const result = await packShots(shots, zipName, (p) => post({ type: 'progress', ...p }));
    post({ type: 'done', ...result }, [result.bytes.buffer]);
  } catch (err) {
    post({
      type: 'error',
      message: unexpectedMessage(
        err,
        'Something went wrong while packing your pictures. Try again.',
      ),
    });
  }
};
