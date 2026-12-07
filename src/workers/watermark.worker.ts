/// <reference lib="webworker" />
/*
 * Worker for the Watermark PDF tool: draws the text or picture mark onto
 * every page with lib/pdf/watermark. It runs off the main thread so the page
 * stays smooth on big files, and nothing it reads ever leaves the device.
 * The messages it takes and sends back (progress through the real stages,
 * the result, or an error) are typed in watermark-protocol.ts.
 */
import { MarkError, watermarkPdf } from '../lib/pdf/watermark';
import type { WatermarkReply, WatermarkWorkerRequest } from './watermark-protocol';
import { unexpectedMessage } from './fail';

const post = (msg: WatermarkReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<WatermarkWorkerRequest>) => {
  const { file, options, image } = event.data;
  try {
    const result = await watermarkPdf(
      { name: file.name, bytes: await file.arrayBuffer(), options, image },
      (p) => post({ type: 'progress', ...p }),
    );
    post({ type: 'done', ...result }, [result.bytes.buffer]);
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof MarkError
          ? err.message
          : unexpectedMessage(err, 'Something went wrong while adding the watermark. Try again.'),
      fileName: file.name,
    });
  }
};
