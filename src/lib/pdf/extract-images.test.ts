import { deflateSync, inflateSync } from 'node:zlib';
import { PDFDocument, PDFHexString, PDFName, type PDFPage, type PDFRef } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { makeJpeg, makePng } from '../../test/make-image';
import { makeLockedPdf } from '../../test/make-locked-pdf';
import { extractImages, scanImages } from './extract-images';

/** Put a hand-made image stream on a page under /Im<n>. */
function addRawImage(
  doc: PDFDocument,
  page: PDFPage,
  dict: Record<string, unknown>,
  data: Uint8Array,
): PDFRef {
  const stream = doc.context.stream(data, { Type: 'XObject', Subtype: 'Image', ...dict });
  const ref = doc.context.register(stream);
  page.node.newXObject('Im', ref);
  return ref;
}

const pngSize = (png: Uint8Array) => {
  const view = new DataView(png.buffer, png.byteOffset);
  return [view.getUint32(16), view.getUint32(20), png[25]];
};

function pngPixels(png: Uint8Array): Uint8Array {
  const view = new DataView(png.buffer, png.byteOffset);
  const len = view.getUint32(33);
  return inflateSync(png.subarray(41, 41 + len));
}

describe('scanImages', () => {
  it('finds jpgs and pngs, once each, with every page they are on', async () => {
    const doc = await PDFDocument.create();
    const jpg = await doc.embedJpg(makeJpeg());
    const png = await doc.embedPng(makePng(60, 40, [200, 10, 10]));
    const p1 = doc.addPage();
    const p2 = doc.addPage();
    const p3 = doc.addPage();
    p1.drawImage(png, { x: 0, y: 0 });
    p2.drawImage(jpg, { x: 0, y: 0 });
    p3.drawImage(png, { x: 0, y: 0 });
    const result = await scanImages('book.pdf', await doc.save());
    expect(result.pages).toBe(3);
    expect(result.skipped).toBe(0);
    expect(result.images.map((i) => [i.kind, i.pages, i.width, i.height])).toEqual([
      ['png', [1, 3], 60, 40],
      ['jpg', [2], 1, 1],
    ]);
    const [first, second] = result.images;
    expect(first?.preview && pngSize(first.preview)).toEqual([60, 40, 2]);
    expect(second?.previewMime).toBe('image/jpeg');
    expect(second?.size).toBe(makeJpeg().byteLength);
  });

  it('looks inside forms and skips fax scans', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    const inner = doc.context.stream(Uint8Array.from([0, 255, 0, 255]), {
      Type: 'XObject',
      Subtype: 'Image',
      Width: 2,
      Height: 2,
      ColorSpace: 'DeviceGray',
      BitsPerComponent: 8,
    });
    const innerRef = doc.context.register(inner);
    const form = doc.context.stream('q /X1 Do Q', {
      Type: 'XObject',
      Subtype: 'Form',
      BBox: [0, 0, 10, 10],
      Resources: { XObject: { X1: innerRef } },
    });
    page.node.newXObject('Fm', doc.context.register(form));
    addRawImage(
      doc,
      page,
      { Width: 8, Height: 8, BitsPerComponent: 1, Filter: 'CCITTFaxDecode' },
      new Uint8Array(4),
    );
    const result = await scanImages('scan.pdf', await doc.save());
    expect(result.images).toHaveLength(1);
    expect(result.images[0]?.width).toBe(2);
    expect(result.skipped).toBe(1);
  });

  it('says when a pdf is locked', async () => {
    await expect(scanImages('secret.pdf', await makeLockedPdf())).rejects.toThrow(
      'secret.pdf is password protected. Unlock it first, then try again.',
    );
  });
});

describe('extractImages', () => {
  it('keeps jpg bytes as they are and names files by page', async () => {
    const doc = await PDFDocument.create();
    const jpg = await doc.embedJpg(makeJpeg());
    for (let i = 0; i < 10; i++) doc.addPage();
    doc.getPage(8).drawImage(jpg, { x: 0, y: 0 });
    const bytes = await doc.save();
    const { images } = await scanImages('trip.pdf', bytes);
    const stages: string[] = [];
    const out = await extractImages(
      { name: 'trip.pdf', bytes, keys: images.map((i) => i.key) },
      (p) => stages.push(p.stage),
    );
    expect(out).toHaveLength(1);
    expect(out[0]?.name).toBe('trip-page-09-1.jpg');
    expect(out[0]?.mime).toBe('image/jpeg');
    expect(Array.from(out[0]?.bytes ?? [])).toEqual(Array.from(makeJpeg()));
    expect(stages).toContain('reading');
    expect(stages).toContain('working');
  });

  it('keeps transparency from a soft mask', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    const mask = doc.context.register(
      doc.context.stream(Uint8Array.from([0, 255]), {
        Type: 'XObject',
        Subtype: 'Image',
        Width: 2,
        Height: 1,
        ColorSpace: 'DeviceGray',
        BitsPerComponent: 8,
      }),
    );
    addRawImage(
      doc,
      page,
      { Width: 2, Height: 1, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, SMask: mask },
      Uint8Array.from([1, 2, 3, 4, 5, 6]),
    );
    const bytes = await doc.save();
    const { images } = await scanImages('a.pdf', bytes);
    // The mask is an image too, but only images drawn on the page are listed.
    expect(images).toHaveLength(1);
    const [pic] = await extractImages({ name: 'a.pdf', bytes, keys: [images[0]?.key ?? ''] });
    expect(pic && pngSize(pic.bytes)).toEqual([2, 1, 6]);
    expect(Array.from(pngPixels(pic?.bytes ?? new Uint8Array()))).toEqual([
      2, 1, 2, 3, 0, 4, 5, 6, 255,
    ]);
  });

  it('undoes a png predictor on a flate image', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    // 2x2 rgb, rows with the "sub" filter.
    const rows = Uint8Array.from([1, 10, 20, 30, 5, 5, 5, 1, 0, 0, 0, 1, 1, 1]);
    addRawImage(
      doc,
      page,
      {
        Width: 2,
        Height: 2,
        ColorSpace: 'DeviceRGB',
        BitsPerComponent: 8,
        Filter: 'FlateDecode',
        DecodeParms: { Predictor: 15, Colors: 3, Columns: 2 },
      },
      Uint8Array.from(deflateSync(rows)),
    );
    const bytes = await doc.save();
    const { images } = await scanImages('p.pdf', bytes);
    const [pic] = await extractImages({ name: 'p.pdf', bytes, keys: [images[0]?.key ?? ''] });
    expect(pic?.name).toBe('p-page-1-1.png');
    expect(Array.from(pngPixels(pic?.bytes ?? new Uint8Array()))).toEqual([
      2, 10, 20, 30, 15, 25, 35, 2, 246, 236, 226, 242, 232, 222,
    ]);
  });

  it('reads an indexed image with a palette string', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    const palette = doc.context.obj([
      PDFName.of('Indexed'),
      PDFName.of('DeviceRGB'),
      1,
      PDFHexString.of('FF00000000FF'),
    ]);
    addRawImage(
      doc,
      page,
      { Width: 2, Height: 1, ColorSpace: palette, BitsPerComponent: 8 },
      Uint8Array.from([1, 0]),
    );
    const bytes = await doc.save();
    const { images } = await scanImages('i.pdf', bytes);
    expect(images).toHaveLength(1);
    const [pic] = await extractImages({ name: 'i.pdf', bytes, keys: [images[0]?.key ?? ''] });
    expect(Array.from(pngPixels(pic?.bytes ?? new Uint8Array()))).toEqual([
      2, 0, 0, 255, 255, 0, 0,
    ]);
  });

  it('complains when nothing chosen is in the file', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    await expect(
      extractImages({ name: 'x.pdf', bytes: await doc.save(), keys: ['99 0'] }),
    ).rejects.toThrow(/None of the chosen images/);
  });
});
