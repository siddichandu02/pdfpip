import { PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFString } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { WIPED_EDITS, editsFrom, type DetailEdits } from './doc-details';
import { DetailsError, readDetails, writeDetails, type DetailsProgress } from './metadata';

const XMP = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><dc:title>Secret plan</dc:title></x:xmpmeta>';

async function makePdf({ xmp = true, custom = true } = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.addPage([300, 400]);
  doc.addPage([300, 400]);
  doc.setTitle('Secret plan');
  doc.setAuthor('Dana Reyes');
  doc.setSubject('Q3 numbers');
  doc.setKeywords(['budget']);
  doc.setCreator('Writer 7');
  doc.setProducer('PDF Maker 2');
  doc.setCreationDate(new Date('2024-03-05T10:20:00Z'));
  doc.setModificationDate(new Date('2024-04-01T08:00:00Z'));
  const info = doc.context.lookup(doc.context.trailerInfo.Info);
  if (custom && info && 'set' in info) {
    // pdf-lib's setKeywords joins with spaces; write the list the way Word does.
    (info as { set: (k: PDFName, v: unknown) => void }).set(
      PDFName.of('Keywords'),
      PDFString.of('budget, travel; Rome'),
    );
    (info as { set: (k: PDFName, v: unknown) => void }).set(
      PDFName.of('Company'),
      PDFHexString.fromText('Acme Ltd'),
    );
  }
  if (xmp) {
    const stream = doc.context.stream(XMP, { Type: 'Metadata', Subtype: 'XML' });
    doc.catalog.set(PDFName.of('Metadata'), doc.context.register(stream));
  }
  return doc.save();
}

/** Every text value and raw stream left anywhere in the saved file. */
async function everything(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const parts: string[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    parts.push(obj.toString());
    if (obj instanceof PDFRawStream) parts.push(Buffer.from(obj.contents).toString('latin1'));
  }
  return parts.join('\n');
}
const hex = (s: string) => PDFHexString.fromText(s).toString().slice(1, -1).toUpperCase();

describe('readDetails', () => {
  it('reads every detail, the extra entries and the XMP flag', async () => {
    const d = await readDetails('plan.pdf', await makePdf());
    expect(d).toMatchObject({
      title: 'Secret plan',
      author: 'Dana Reyes',
      subject: 'Q3 numbers',
      keywords: ['budget', 'travel', 'Rome'],
      creator: 'Writer 7',
      producer: 'PDF Maker 2',
      created: '2024-03-05T10:20:00.000Z',
      modified: '2024-04-01T08:00:00.000Z',
      custom: [{ key: 'Company', value: 'Acme Ltd' }],
      hasXmp: true,
      pages: 2,
    });
  });

  it('copes with a file that has no details at all', async () => {
    const doc = await PDFDocument.create({ updateMetadata: false });
    doc.addPage();
    const d = await readDetails('bare.pdf', await doc.save());
    expect(d).toMatchObject({ title: '', keywords: [], created: null, custom: [], hasXmp: false });
  });

  it('explains damaged files', async () => {
    await expect(readDetails('x.pdf', new TextEncoder().encode('nope'))).rejects.toThrow(
      DetailsError,
    );
  });
});

describe('writeDetails', () => {
  it('writes the new details and keeps what was asked', async () => {
    const original = await makePdf();
    const before = await readDetails('plan.pdf', original);
    const edits: DetailEdits = {
      ...editsFrom(before),
      title: '  Summer   trip ',
      author: 'Sam',
      keywords: ['photos', 'Photos', 'Italy'],
      keepApps: false,
    };
    const seen: DetailsProgress[] = [];
    const result = await writeDetails({ name: 'plan.pdf', bytes: original, edits }, (p) =>
      seen.push(p),
    );
    expect(result).toMatchObject({ name: 'plan-edited.pdf', wiped: false });
    const after = await readDetails('plan-edited.pdf', result.bytes);
    expect(after).toMatchObject({
      title: 'Summer trip',
      author: 'Sam',
      subject: 'Q3 numbers',
      keywords: ['photos', 'Italy'],
      creator: '',
      producer: '',
      created: before.created,
      modified: before.modified,
      custom: [{ key: 'Company', value: 'Acme Ltd' }],
      hasXmp: false,
      pages: 2,
    });
    expect(seen.map((p) => p.stage)).toEqual([
      'reading',
      'reading',
      'working',
      'working',
      'packing',
      'packing',
    ]);
  });

  it('removes everything and leaves no trace of the old values', async () => {
    const result = await writeDetails({
      name: 'plan.pdf',
      bytes: await makePdf(),
      edits: WIPED_EDITS,
    });
    expect(result).toMatchObject({ name: 'plan-clean.pdf', wiped: true, kept: 0 });
    const doc = await PDFDocument.load(result.bytes, { updateMetadata: false });
    expect(doc.context.trailerInfo.Info).toBeUndefined();
    const all = await everything(result.bytes);
    for (const old of ['Secret plan', 'Dana Reyes', 'Writer 7', 'PDF Maker 2', 'Acme Ltd']) {
      expect(all).not.toContain(hex(old));
    }
    expect(all).not.toContain('xmpmeta');
    expect(all).not.toContain('Secret plan');
    const after = await readDetails('plan-clean.pdf', result.bytes);
    expect(after).toMatchObject({ title: '', creator: '', created: null, custom: [] });
  });

  it('does not add its own name or a new date', async () => {
    const doc = await PDFDocument.create({ updateMetadata: false });
    doc.addPage();
    const result = await writeDetails({
      name: 'a.pdf',
      bytes: await doc.save(),
      edits: { ...WIPED_EDITS, title: 'Hello' },
    });
    const after = await readDetails('a.pdf', result.bytes);
    expect(after).toMatchObject({ title: 'Hello', producer: '', creator: '', modified: null });
  });

  it('keeps titles in any script', async () => {
    const doc = await PDFDocument.create({ updateMetadata: false });
    doc.addPage();
    const result = await writeDetails({
      name: 'a.pdf',
      bytes: await doc.save(),
      edits: { ...WIPED_EDITS, title: 'Отчёт 2024 — 東京' },
    });
    expect((await readDetails('a.pdf', result.bytes)).title).toBe('Отчёт 2024 — 東京');
  });
});
