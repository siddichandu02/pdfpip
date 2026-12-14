import { inflateSync } from 'node:zlib';
import { PDFArray, PDFDocument, PDFName, PDFRawStream, degrees, type PDFObject } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { DEFAULT_NUMBER_OPTIONS, stampWords, type NumberOptions } from './number-format';
import { NumberError, numberPdf, type NumberProgress } from './page-numbers';

async function makePdf(pages: number, rotation = 0): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([600, 800]).setRotation(degrees(rotation));
  return doc.save();
}

const opts = (o: Partial<NumberOptions> = {}): NumberOptions => ({
  ...DEFAULT_NUMBER_OPTIONS,
  ...o,
});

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

/** Labels and text matrices written on a page. */
function written(text: string) {
  const labels = [...text.matchAll(/<([0-9A-Fa-f]+)> Tj/g)].map((m) =>
    (m[1] ?? '').replace(/../g, (h) => String.fromCharCode(parseInt(h, 16))),
  );
  const matrices = [
    ...text.matchAll(/(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) Tm/g),
  ].map((m) => m.slice(1, 7).map(Number));
  return { labels, matrices };
}

describe('numberPdf', () => {
  it('writes a number on every page and reports real progress', async () => {
    const seen: NumberProgress[] = [];
    const result = await numberPdf(
      { name: 'thesis.pdf', bytes: await makePdf(3), options: opts({ style: 'of' }) },
      (p) => seen.push(p),
    );
    expect(result).toMatchObject({
      name: 'thesis-numbered.pdf',
      pages: 3,
      numbered: 3,
      first: '1 of 3',
      last: '3 of 3',
    });
    const doc = await PDFDocument.load(result.bytes);
    expect([0, 1, 2].map((i) => written(pageText(doc, i)).labels)).toEqual([
      ['1 of 3'],
      ['2 of 3'],
      ['3 of 3'],
    ]);
    expect(seen.filter((p) => p.stage === 'working').map((p) => p.progress)).toEqual([
      0,
      1 / 3,
      2 / 3,
      1,
    ]);
  });

  it('stamps Spanish words with their accents', async () => {
    const result = await numberPdf(
      {
        name: 'tesis.pdf',
        bytes: await makePdf(2),
        options: opts({ style: 'page', words: stampWords('es') }),
      },
      () => {},
    );
    expect(result).toMatchObject({ first: 'Página 1', last: 'Página 2' });
  });

  it('skips the cover', async () => {
    const result = await numberPdf({
      name: 'a.pdf',
      bytes: await makePdf(3),
      options: opts({ skipFirst: true, start: 1 }),
    });
    expect(result).toMatchObject({ numbered: 2, first: '1', last: '2' });
    const doc = await PDFDocument.load(result.bytes);
    expect(written(pageText(doc, 0)).labels).toEqual([]);
    expect(written(pageText(doc, 1)).labels).toEqual(['1']);
  });

  it('puts the number in the chosen corner', async () => {
    const result = await numberPdf({
      name: 'a.pdf',
      bytes: await makePdf(1),
      options: opts({ position: 'top-right', size: 'large' }),
    });
    const doc = await PDFDocument.load(result.bytes);
    const [m] = written(pageText(doc, 0)).matrices;
    expect(m).toBeDefined();
    const [, , , , x, y] = m as number[];
    expect(x).toBeGreaterThan(530);
    expect(x).toBeLessThan(564);
    expect(y).toBeCloseTo(800 - 36 - 14 * 0.72, 1);
  });

  it('keeps numbers level on pages saved sideways', async () => {
    const result = await numberPdf({
      name: 'a.pdf',
      bytes: await makePdf(1, 90),
      options: opts({ position: 'bottom-left' }),
    });
    const doc = await PDFDocument.load(result.bytes);
    const [m] = written(pageText(doc, 0)).matrices;
    // Rotated 90 degrees: cos 0, sin 1. Shown bottom left is the page's bottom right.
    const [a, b, , , x, y] = m as number[];
    expect(a).toBeCloseTo(0);
    expect(b).toBeCloseTo(1);
    expect(x).toBeCloseTo(600 - 36);
    expect(y).toBeCloseTo(36);
  });

  it('explains files it cannot read', async () => {
    await expect(
      numberPdf({ name: 'junk.pdf', bytes: new Uint8Array([1, 2, 3]), options: opts() }),
    ).rejects.toBeInstanceOf(NumberError);
  });
});
