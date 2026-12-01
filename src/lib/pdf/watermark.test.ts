import { inflateSync } from 'node:zlib';
import { PDFArray, PDFDocument, PDFName, PDFRawStream, degrees, type PDFObject } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { makePng } from '../../test/make-image';
import { MarkError, watermarkPdf, type MarkProgress } from './watermark';
import { DEFAULT_MARK_OPTIONS, type MarkOptions } from './watermark-layout';

async function makePdf(pages: number, rotation = 0): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([600, 800]).setRotation(degrees(rotation));
  return doc.save();
}

const opts = (o: Partial<MarkOptions> = {}): MarkOptions => ({ ...DEFAULT_MARK_OPTIONS, ...o });

function pageText(doc: PDFDocument, index: number): string {
  const contents = doc.getPage(index).node.Contents();
  const parts: PDFObject[] =
    contents instanceof PDFArray ? contents.asArray() : contents ? [contents] : [];
  return parts
    .map((ref) => {
      const stream = doc.context.lookup(ref);
      if (!(stream instanceof PDFRawStream)) return '';
      const raw = Buffer.from(stream.contents);
      const flate = String(stream.dict.get(PDFName.of('Filter')) ?? '').includes('Flate');
      return (flate ? inflateSync(raw) : raw).toString('latin1');
    })
    .join('\n');
}

const words = (text: string) =>
  [...text.matchAll(/<([0-9A-Fa-f]+)> Tj/g)].map((m) =>
    (m[1] ?? '').replace(/../g, (h) => String.fromCharCode(parseInt(h, 16))),
  );

const matrices = (text: string) =>
  [...text.matchAll(/(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) Tm/g)].map(
    (m) => m.slice(1, 7).map(Number),
  );

describe('watermarkPdf', () => {
  it('writes the words on every page, see-through, with real progress', async () => {
    const seen: MarkProgress[] = [];
    const result = await watermarkPdf(
      { name: 'deal.pdf', bytes: await makePdf(3), options: opts({ text: 'DRAFT' }) },
      (p) => seen.push(p),
    );
    expect(result).toMatchObject({ name: 'deal-watermarked.pdf', pages: 3, perPage: 1 });
    const doc = await PDFDocument.load(result.bytes);
    for (const i of [0, 1, 2]) {
      const text = pageText(doc, i);
      expect(words(text)).toEqual(['DRAFT']);
      expect(text).toMatch(/\/GS-?\d+ gs/);
    }
    const ext = doc.getPage(0).node.Resources()?.lookup(PDFName.of('ExtGState'));
    expect(String(ext)).toContain('/ca 0.25');
    expect(seen.filter((p) => p.stage === 'working').map((p) => p.progress)).toEqual([
      0,
      1 / 3,
      2 / 3,
      1,
    ]);
  });

  it('turns the words by the angle and centres them', async () => {
    const result = await watermarkPdf({
      name: 'a.pdf',
      bytes: await makePdf(1),
      options: opts({ text: 'DRAFT', angle: 90 }),
    });
    const doc = await PDFDocument.load(result.bytes);
    const [m] = matrices(pageText(doc, 0));
    // cos 90, sin 90: text runs straight up.
    expect(m?.[0]).toBeCloseTo(0);
    expect(m?.[1]).toBeCloseTo(1);
    // Origin sits right of the middle (half the cap height) and below it.
    expect(m?.[4]).toBeGreaterThan(300);
    expect(m?.[5]).toBeLessThan(400);
  });

  it('adds the page rotation for pages saved sideways', async () => {
    const result = await watermarkPdf({
      name: 'a.pdf',
      bytes: await makePdf(1, 90),
      options: opts({ angle: 0 }),
    });
    const doc = await PDFDocument.load(result.bytes);
    const [m] = matrices(pageText(doc, 0));
    expect(m?.[0]).toBeCloseTo(0);
    expect(m?.[1]).toBeCloseTo(1);
  });

  it('tiles the words', async () => {
    const result = await watermarkPdf({
      name: 'a.pdf',
      bytes: await makePdf(2),
      options: opts({ layout: 'tiled', scale: 0.25 }),
    });
    expect(result.perPage).toBeGreaterThan(6);
    const doc = await PDFDocument.load(result.bytes);
    expect(words(pageText(doc, 1))).toHaveLength(result.perPage);
  });

  it('stamps a picture', async () => {
    const result = await watermarkPdf({
      name: 'a.pdf',
      bytes: await makePdf(2),
      options: opts({ kind: 'image', opacity: 0.5 }),
      image: { bytes: makePng(40, 20), type: 'png' },
    });
    const doc = await PDFDocument.load(result.bytes);
    const text = pageText(doc, 0);
    expect(text).toMatch(/\/Image-?\d+ Do/);
    // 70% of a 600 pt page wide, half as tall.
    expect(text).toMatch(/420 0 0 210 /);
  });

  it('explains what is missing or wrong', async () => {
    const bytes = await makePdf(1);
    await expect(
      watermarkPdf({ name: 'a.pdf', bytes, options: opts({ text: ' ' }) }),
    ).rejects.toThrow(MarkError);
    await expect(
      watermarkPdf({ name: 'a.pdf', bytes, options: opts({ text: 'Привет' }) }),
    ).rejects.toThrow(/can't use/);
    await expect(
      watermarkPdf({ name: 'a.pdf', bytes, options: opts({ kind: 'image' }) }),
    ).rejects.toThrow(/Pick a picture/);
    await expect(
      watermarkPdf({
        name: 'a.pdf',
        bytes,
        options: opts({ kind: 'image' }),
        image: { bytes: new Uint8Array([1, 2, 3]), type: 'png' },
      }),
    ).rejects.toThrow(/picture could not be read/);
    await expect(
      watermarkPdf({ name: 'bad.pdf', bytes: new Uint8Array([1, 2]), options: opts() }),
    ).rejects.toThrow(/bad.pdf could not be read/);
  });
});
