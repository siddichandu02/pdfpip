/// <reference lib="webworker" />
/*
 * Worker for the Favicon maker tool: draws every icon size from the logo,
 * writes the web manifest and zips it all with JSZip. It runs off the main
 * thread so the page stays smooth on big files, and nothing it reads ever
 * leaves the device. The messages it takes and sends back (progress through
 * the real stages, the result, or an error) are typed in icons-protocol.ts.
 */
import JSZip from 'jszip';
import {
  buildIco,
  ICO_NAME,
  ICO_SIZES,
  ICON_FILES,
  layoutIcon,
  manifestFor,
  MANIFEST_NAME,
  paintIcon,
  tagsFile,
  TAGS_NAME,
  ZIP_FILES,
  type IconLook,
  type IconVariant,
} from '../lib/image/favicon';
import { unexpectedMessage } from './fail';
import type { IconsReply, IconsRequest } from './icons-protocol';

const post = (msg: IconsReply, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

const make = (w: number, h: number) => new OffscreenCanvas(w, h);

async function iconPng(pic: ImageBitmap, size: number, look: IconLook, variant: IconVariant) {
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  paintIcon(ctx, layoutIcon(pic.width, pic.height, size, look, variant), pic, make);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer());
}

self.onmessage = async (event: MessageEvent<IconsRequest>) => {
  const { files, settings, undecoded = [] } = event.data;
  const { look, site, name } = settings;
  const file = files[0];
  let opening: string | undefined = file?.name;
  try {
    if (!file || undecoded.includes(0)) throw new Error('not decoded');
    post({ type: 'progress', stage: 'reading', progress: 0.1 });
    const pic = await createImageBitmap(file, { imageOrientation: 'from-image' });
    opening = undefined;

    post({ type: 'progress', stage: 'working', progress: 0 });
    const zip = new JSZip();
    const steps = ICO_SIZES.length + ICON_FILES.length;
    let done = 0;
    const tick = () => {
      done += 1;
      post({ type: 'progress', stage: 'working', progress: done / steps });
    };
    const ico = [];
    for (const size of ICO_SIZES) {
      ico.push({ size, png: await iconPng(pic, size, look, 'plain') });
      tick();
    }
    zip.file(ICO_NAME, buildIco(ico));
    let preview: Uint8Array | null = null;
    for (const icon of ICON_FILES) {
      const png = await iconPng(pic, icon.size, look, icon.variant);
      zip.file(icon.name, png);
      if (icon.size === 512 && icon.variant === 'plain') preview = png.slice();
      tick();
    }
    pic.close();

    post({ type: 'progress', stage: 'packing', progress: 0.5 });
    zip.file(MANIFEST_NAME, manifestFor(site, look));
    zip.file(TAGS_NAME, tagsFile(site));
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    const shown = preview ?? new Uint8Array();
    post({ type: 'done', bytes, name, files: ZIP_FILES, preview: shown }, [
      bytes.buffer,
      shown.buffer,
    ]);
  } catch (err) {
    post({
      type: 'error',
      message: opening
        ? `${opening} could not be opened. Add it again or try another picture.`
        : unexpectedMessage(err, 'Something went wrong while making your icons. Try again.'),
      fileName: opening,
    });
  }
};
