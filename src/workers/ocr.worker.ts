/// <reference lib="webworker" />
/*
 * Worker for the Image to text tool: starts the OCR engine (bundled with the
 * site), loads the language packs the page sends and reads the text in each
 * picture with lib/ocr/engine. It runs off the main thread so the page stays
 * smooth on big files, and nothing it reads ever leaves the device. The
 * messages it takes and sends back (progress through the real stages, the
 * result, or an error) are typed in ocr-protocol.ts.
 */
import loadCore from 'tesseract.js-core/tesseract-core-simd-lstm.js';
import wasmUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm?url';
import { OcrError, readPictures } from '../lib/ocr/engine';
import { unexpectedMessage } from './fail';
import type { OcrReply, OcrWorkerRequest } from './ocr-protocol';

const post = (msg: OcrReply) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg);

/** A tiny module that uses a 128-bit vector; browsers that cannot run it cannot run the reader. */
const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15,
  253, 98, 11,
]);

async function getWasm(): Promise<Uint8Array | null> {
  try {
    const res = await fetch(wasmUrl);
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

// Fetched as soon as this worker starts, so reading also works with the connection off.
const early = getWasm();

self.onmessage = async (event: MessageEvent<OcrWorkerRequest>) => {
  const { pictures, packs } = event.data;
  try {
    if (typeof WebAssembly !== 'object' || !WebAssembly.validate(SIMD_PROBE))
      throw new OcrError(
        'This browser is too old to read text from photos. Update it (Safari 16.4 or later), or use a current Chrome, Firefox or Edge.',
      );
    const wasmBinary = (await early) ?? (await getWasm());
    if (!wasmBinary)
      throw new OcrError(
        'The text reader could not be downloaded. Check your connection and try again. It is only needed once.',
      );
    let onPercent: (percent: number) => void = () => {};
    const core = await loadCore({ wasmBinary, TesseractProgress: (p) => onPercent(p) });
    const result = await readPictures(
      core,
      packs,
      pictures,
      (stage, progress) => post({ type: 'progress', stage, progress }),
      (fn) => {
        onPercent = fn;
      },
    );
    post({ type: 'done', ...result });
  } catch (err) {
    post({
      type: 'error',
      message:
        err instanceof OcrError
          ? err.message
          : unexpectedMessage(err, 'Something went wrong while reading your photos. Try again.'),
    });
  }
};
