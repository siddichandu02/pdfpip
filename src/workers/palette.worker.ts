/// <reference lib="webworker" />
/*
 * Worker for the Colour palette tool: paints the palette card and writes the
 * colour files (CSS, Tailwind, Sass and JSON), zipped with JSZip. It runs
 * off the main thread so the page stays smooth on big files, and nothing it
 * reads ever leaves the device. The messages it takes and sends back
 * (progress through the real stages, the result, or an error) are typed in
 * palette-protocol.ts.
 */
import JSZip from 'jszip';
import { EXPORT_FILES, exportPalette, type ExportFormat } from '../lib/image/palette';
import { cardLayout, paintCard } from '../lib/image/palette-card';
import { unexpectedMessage } from './fail';
import type { PaletteReply, PaletteRequest } from './palette-protocol';

const post = (msg: PaletteReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

const CARD_FILE = 'palette-card.png';

self.onmessage = async (event: MessageEvent<PaletteRequest>) => {
  const { files, settings, undecoded = [] } = event.data;
  const { swatches, name } = settings;
  const file = files[0];
  let opening: string | undefined = file?.name;
  try {
    post({ type: 'progress', stage: 'reading', progress: 0.1 });
    // The card still works without the photo, e.g. a HEIC this browser cannot open.
    const photo =
      file && !undecoded.includes(0)
        ? await createImageBitmap(file, { imageOrientation: 'from-image' })
        : null;
    opening = undefined;

    post({ type: 'progress', stage: 'working', progress: 0.4 });
    const layout = cardLayout(swatches.length, photo ? photo.width / photo.height : null);
    const canvas = new OffscreenCanvas(layout.width, layout.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    paintCard(ctx, layout, swatches, photo);
    photo?.close();
    const card = new Uint8Array(
      await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer(),
    );

    post({ type: 'progress', stage: 'packing', progress: 0.8 });
    const zip = new JSZip();
    zip.file(CARD_FILE, card, { compression: 'STORE' });
    for (const format of Object.keys(EXPORT_FILES) as ExportFormat[]) {
      zip.file(EXPORT_FILES[format], exportPalette(swatches, format));
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    const copy = card.slice();
    post(
      { type: 'done', bytes, name, files: [CARD_FILE, ...Object.values(EXPORT_FILES)], card: copy },
      [bytes.buffer, copy.buffer],
    );
  } catch (err) {
    post({
      type: 'error',
      message: opening
        ? `${opening} could not be opened. Add it again or try another photo.`
        : unexpectedMessage(err, 'Something went wrong while saving your palette. Try again.'),
      fileName: opening,
    });
  }
};
