import { PDFDocument, degrees } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  OrganizeError,
  organizeName,
  organizePdf,
  type OrganizeProgress,
  type OrganizeSlot,
} from './organize';

/** Pages get widths base+1, base+2, ... so tests can tell which ones came out. */
async function makePdf(pages: number, base = 100, rotation = 0): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([base + 1 + i, 300]).setRotation(degrees(rotation));
  return doc.save();
}

async function open(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((p) => ({ width: p.getWidth(), angle: p.getRotation().angle }));
}

const page = (file: number, n: number, turns = 0): OrganizeSlot => ({
  kind: 'page',
  file,
  page: n,
  turns,
});
const blank = (turns = 0): OrganizeSlot => ({ kind: 'blank', turns });

describe('organizeName', () => {
  it('adds a suffix', () => {
    expect(organizeName('notes.PDF')).toBe('notes-organized.pdf');
    expect(organizeName('')).toBe('document-organized.pdf');
    expect(organizeName()).toBe('document-organized.pdf');
  });
});

describe('organizePdf', () => {
  it('mixes pages from two files in any order', async () => {
    const sources = [
      { name: 'a.pdf', bytes: await makePdf(3, 100) },
      { name: 'b.pdf', bytes: await makePdf(2, 200) },
    ];
    const result = await organizePdf({
      sources,
      slots: [page(1, 1), page(0, 0), page(1, 0), page(0, 2)],
    });
    expect(result.name).toBe('a-organized.pdf');
    expect(result.pages).toBe(4);
    expect((await open(result.bytes)).map((p) => p.width)).toEqual([202, 101, 201, 103]);
  });

  it('repeats a page as often as it is used', async () => {
    const result = await organizePdf({
      sources: [{ name: 'a.pdf', bytes: await makePdf(2) }],
      slots: [page(0, 0), page(0, 0), page(0, 1), page(0, 0)],
    });
    expect((await open(result.bytes)).map((p) => p.width)).toEqual([101, 101, 102, 101]);
  });

  it('adds blank pages the size of their neighbour', async () => {
    const result = await organizePdf({
      sources: [{ name: 'a.pdf', bytes: await makePdf(2) }],
      slots: [blank(), page(0, 1), blank(), page(0, 0)],
    });
    expect(result.blanks).toBe(2);
    expect((await open(result.bytes)).map((p) => p.width)).toEqual([102, 102, 102, 101]);
  });

  it('gives a blank page the shown size of a sideways neighbour', async () => {
    const result = await organizePdf({
      sources: [{ name: 'a.pdf', bytes: await makePdf(1, 100, 90) }],
      slots: [page(0, 0), blank()],
    });
    const doc = await PDFDocument.load(result.bytes);
    const added = doc.getPage(1);
    expect(added.getWidth()).toBe(300);
    expect(added.getHeight()).toBe(101);
  });

  it('makes A4 pages when there is nothing else', async () => {
    const result = await organizePdf({
      sources: [{ name: 'a.pdf', bytes: await makePdf(1) }],
      slots: [blank()],
    });
    const doc = await PDFDocument.load(result.bytes);
    expect(Math.round(doc.getPage(0).getWidth())).toBe(595);
  });

  it('adds turns to the rotation a page already has', async () => {
    const result = await organizePdf({
      sources: [{ name: 'a.pdf', bytes: await makePdf(2, 100, 90) }],
      slots: [page(0, 0, 1), page(0, 1, -1), blank(2)],
    });
    expect((await open(result.bytes)).map((p) => p.angle)).toEqual([180, 0, 180]);
  });

  it('reports every stage in order and ends at 1', async () => {
    const seen: OrganizeProgress[] = [];
    await organizePdf(
      { sources: [{ name: 'a.pdf', bytes: await makePdf(2) }], slots: [page(0, 1), page(0, 0)] },
      (p) => seen.push(p),
    );
    expect([...new Set(seen.map((p) => p.stage))]).toEqual(['reading', 'working', 'packing']);
    expect(seen.at(-1)).toEqual({ stage: 'packing', progress: 1 });
  });

  it('refuses an empty result', async () => {
    await expect(
      organizePdf({ sources: [{ name: 'a.pdf', bytes: await makePdf(1) }], slots: [] }),
    ).rejects.toThrow('A PDF cannot be empty');
  });

  it('names the file it cannot read', async () => {
    const err = await organizePdf({
      sources: [
        { name: 'good.pdf', bytes: await makePdf(1) },
        { name: 'broken.pdf', bytes: new TextEncoder().encode('not a pdf') },
      ],
      slots: [page(0, 0)],
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(OrganizeError);
    expect((err as OrganizeError).fileName).toBe('broken.pdf');
    expect((err as Error).message).toMatch(/broken\.pdf could not be read/);
  });

  it('catches a page list that points past the end', async () => {
    await expect(
      organizePdf({ sources: [{ name: 'a.pdf', bytes: await makePdf(1) }], slots: [page(0, 4)] }),
    ).rejects.toThrow('out of date');
  });
});
