import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { MergeError, mergePdfs, mergedName, type MergeProgress } from './merge';

async function makePdf(pages: number, width = 612): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([width, 792]);
    page.drawText(`Page ${i + 1}`, { x: 72, y: 700, size: 24, font });
  }
  return doc.save();
}

describe('mergePdfs', () => {
  it('keeps every page in order', async () => {
    const a = await makePdf(2, 300);
    const b = await makePdf(3, 500);
    const merged = await mergePdfs([
      { name: 'a.pdf', bytes: a },
      { name: 'b.pdf', bytes: b },
    ]);
    expect(merged.pages).toBe(5);
    const result = await PDFDocument.load(merged.bytes);
    expect(result.getPageCount()).toBe(5);
    const widths = result.getPages().map((p) => p.getWidth());
    expect(widths).toEqual([300, 300, 500, 500, 500]);
  });

  it('reports stages in order and ends at packing 1', async () => {
    const events: MergeProgress[] = [];
    await mergePdfs(
      [
        { name: 'a.pdf', bytes: await makePdf(1) },
        { name: 'b.pdf', bytes: await makePdf(1) },
      ],
      (p) => events.push(p),
    );
    const stages = [...new Set(events.map((e) => e.stage))];
    expect(stages).toEqual(['reading', 'working', 'packing']);
    expect(events.filter((e) => e.stage === 'reading').map((e) => e.progress)).toEqual([0, 1]);
    expect(events.filter((e) => e.stage === 'working').map((e) => e.progress)).toEqual([0, 0.5, 1]);
    expect(events.at(-1)).toEqual({ stage: 'packing', progress: 1 });
  });

  it('names the file it could not read', async () => {
    const bad = new TextEncoder().encode('not a pdf at all');
    await expect(
      mergePdfs([
        { name: 'good.pdf', bytes: await makePdf(1) },
        { name: 'broken.pdf', bytes: bad },
      ]),
    ).rejects.toMatchObject({ name: 'MergeError', fileName: 'broken.pdf' });
  });

  it('catches a file with a pdf header but a broken body', async () => {
    const junk = new TextEncoder().encode('%PDF-1.4 nope');
    await expect(
      mergePdfs([
        { name: 'fine.pdf', bytes: await makePdf(1) },
        { name: 'junk.pdf', bytes: junk },
      ]),
    ).rejects.toMatchObject({ name: 'MergeError', fileName: 'junk.pdf' });
  });

  it('reads each file only when its turn comes', async () => {
    const order: string[] = [];
    const lazy = (name: string, pages: number) => ({
      name,
      bytes: async () => {
        order.push(`read ${name}`);
        return makePdf(pages);
      },
    });
    const merged = await mergePdfs([lazy('a.pdf', 1), lazy('b.pdf', 2)], (p) => {
      if (p.stage === 'working') order.push(`working ${p.progress}`);
    });
    expect(merged.pages).toBe(3);
    expect(order).toEqual(['read a.pdf', 'working 0', 'working 0.5', 'read b.pdf', 'working 1']);
  });

  it('lets a file that cannot be read from disk fail on its own terms', async () => {
    const gone = new DOMException('moved', 'NotReadableError');
    await expect(
      mergePdfs([
        {
          name: 'moved.pdf',
          bytes: () => Promise.reject(gone),
        },
      ]),
    ).rejects.toBe(gone);
  });

  it('refuses an empty list', async () => {
    await expect(mergePdfs([])).rejects.toBeInstanceOf(MergeError);
  });
});

describe('mergedName', () => {
  it('adds a suffix to the first file name', () => {
    expect(mergedName('Report.PDF')).toBe('Report-merged.pdf');
    expect(mergedName('')).toBe('merged.pdf');
    expect(mergedName()).toBe('merged.pdf');
  });
});
