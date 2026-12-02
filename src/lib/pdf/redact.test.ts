import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFObject,
  PDFRawStream,
  PDFRef,
  PDFString,
  StandardFonts,
  decodePDFRawStream,
  degrees,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { makeJpeg, makePng } from '../../test/make-image';
import { RedactError, redactPdf, type PagePicture } from './redact';

const N = PDFName.of;
const pic = (page: number, width = 600, height = 800): PagePicture => ({
  page,
  bytes: makeJpeg(),
  width,
  height,
});

/** Everything readable in a saved file: streams decoded, strings in plain text. */
async function everything(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const out: string[] = [];
  const walk = (obj: PDFObject | undefined) => {
    if (obj instanceof PDFString || obj instanceof PDFHexString) out.push(obj.decodeText());
    else if (obj instanceof PDFName) out.push(obj.asString());
    else if (obj instanceof PDFArray) obj.asArray().forEach(walk);
    else if (obj instanceof PDFDict) obj.entries().forEach(([, v]) => walk(v));
    else if (obj instanceof PDFRawStream) {
      walk(obj.dict);
      if (obj.dict.lookup(N('Subtype')) === N('Image')) return;
      const text = new TextDecoder('latin1').decode(decodePDFRawStream(obj).decode());
      out.push(
        text,
        // pdf-lib writes page text as hex.
        text.replace(/<([0-9A-F]+)>/g, (_, hex: string) =>
          (hex.match(/../g) ?? []).map((h) => String.fromCharCode(parseInt(h, 16))).join(''),
        ),
      );
    }
  };
  for (const [, obj] of doc.context.enumerateIndirectObjects()) walk(obj);
  return out.join('\n');
}

const images = (doc: PDFDocument) =>
  doc.context
    .enumerateIndirectObjects()
    .filter(([, o]) => o instanceof PDFRawStream && o.dict.lookup(N('Subtype')) === N('Image'))
    .length;

async function make() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const one = doc.addPage([600, 800]);
  one.drawText('SECRET-TEXT', { x: 50, y: 700, font });
  const two = doc.addPage([600, 800]);
  two.drawText('PUBLIC-TEXT', { x: 50, y: 700, font });
  return { doc, one, two, font };
}

const run = async (doc: PDFDocument, pictures = [pic(1)]) =>
  redactPdf({ name: 'lease.pdf', bytes: await doc.save(), pictures, boxes: 2 });

describe('redactPdf', () => {
  it('turns a covered page into a picture and leaves the others alone', async () => {
    const { doc } = await make();
    const before = await everything(await doc.save());
    expect(before).toContain('SECRET-TEXT');
    const out = await run(doc);
    expect(out).toMatchObject({ name: 'lease-redacted.pdf', pages: [1], boxes: 2 });
    const text = await everything(out.bytes);
    expect(text).not.toContain('SECRET-TEXT');
    expect(text).toContain('PUBLIC-TEXT');
    const saved = await PDFDocument.load(out.bytes);
    expect(saved.getPageCount()).toBe(2);
    expect(images(saved)).toBe(1);
  });

  it('keeps the shown size of a turned page and drops the turn', async () => {
    const { doc, one } = await make();
    one.setRotation(degrees(90));
    one.setCropBox(10, 10, 300, 200);
    const out = await run(doc, [pic(1, 200, 300)]);
    const page = (await PDFDocument.load(out.bytes)).getPage(0);
    expect(page.getSize()).toEqual({ width: 200, height: 300 });
    expect(page.getCropBox()).toMatchObject({ x: 0, y: 0, width: 200, height: 300 });
    expect(page.getRotation().angle).toBe(0);
  });

  it('deletes details, bookmarks, tags, attachments and scripts', async () => {
    const { doc, one, two } = await make();
    doc.setTitle('LEAK-TITLE');
    const { context, catalog } = doc;
    const str = (s: string) => PDFString.of(s);
    catalog.set(N('Metadata'), context.register(context.stream('LEAK-XMP')));
    catalog.set(N('OpenAction'), context.obj({ S: 'JavaScript', JS: str('LEAK-OPEN') }));
    catalog.set(
      N('Outlines'),
      context.register(context.obj({ First: { Title: str('LEAK-BOOKMARK'), Dest: [one.ref] } })),
    );
    catalog.set(
      N('StructTreeRoot'),
      context.register(context.obj({ K: { S: 'P', ActualText: str('LEAK-TAG'), Pg: one.ref } })),
    );
    one.node.set(N('PieceInfo'), context.obj({ App: { Private: str('LEAK-PIECE') } }));
    two.node.set(N('PieceInfo'), context.obj({ App: { Private: str('LEAK-PIECE') } }));
    await doc.attach(Uint8Array.from(Buffer.from('LEAK-FILE')), 'leak.txt', {});
    const out = await run(doc);
    const text = await everything(out.bytes);
    expect(text).not.toMatch(/LEAK/);
    const saved = await PDFDocument.load(out.bytes, { updateMetadata: false });
    expect(saved.getTitle()).toBeUndefined();
  });

  it('drops leftovers nothing points to, like an older copy of the page', async () => {
    const { doc } = await make();
    doc.context.register(doc.context.stream('LEAK-OLD-VERSION'));
    const out = await run(doc);
    expect(await everything(out.bytes)).not.toContain('LEAK');
  });

  it('removes notes, links and fields of the covered page, even when another page points there', async () => {
    const { doc, one, two } = await make();
    const { context } = doc;
    const note = context.register(
      context.obj({ Type: 'Annot', Subtype: 'Text', Contents: PDFString.of('LEAK-NOTE') }),
    );
    one.node.set(N('Annots'), context.obj([note]));
    const reply = context.register(
      context.obj({ Type: 'Annot', Subtype: 'Text', Contents: PDFString.of('KEPT'), IRT: note }),
    );
    const link = context.register(
      context.obj({ Type: 'Annot', Subtype: 'Link', Dest: [one.ref, 'Fit'] }),
    );
    two.node.set(N('Annots'), context.obj([reply, link]));
    const form = doc.getForm();
    const gone = form.createTextField('person.name');
    gone.setText('LEAK-ANSWER');
    gone.addToPage(one, { x: 50, y: 500, width: 100, height: 20 });
    const kept = form.createTextField('city');
    kept.setText('Columbus');
    kept.addToPage(two, { x: 50, y: 500, width: 100, height: 20 });

    const out = await run(doc);
    const text = await everything(out.bytes);
    expect(text).not.toMatch(/LEAK/);
    expect(text).toContain('KEPT');
    const saved = await PDFDocument.load(out.bytes);
    expect(
      saved
        .getForm()
        .getFields()
        .map((f) => f.getName()),
    ).toEqual(['city']);
    expect(saved.getForm().getTextField('city').getText()).toBe('Columbus');
    // The link still leads to the (now clean) first page.
    const annots = saved.getPage(1).node.Annots();
    const dest = annots?.lookup(1, PDFDict).lookup(N('Dest'), PDFArray).get(0);
    expect(dest).toBe(saved.getPage(0).ref);
  });

  it('cleans pictures out of a list every page shares', async () => {
    const { doc, one, two } = await make();
    const secret = await doc.embedPng(makePng(3, 3));
    const open = await doc.embedPng(makePng(2, 2));
    await doc.flush();
    const { context } = doc;
    const shared = context.register(
      context.obj({
        Font: {
          F1: (one.node.Resources()?.lookup(N('Font'), PDFDict) as PDFDict).values()[0] as PDFRef,
        },
        XObject: { Secret: secret.ref, Open: open.ref },
        Properties: { MC0: { ActualText: PDFString.of('LEAK-PROPS') } },
      }),
    );
    const parent = one.node.Parent() as PDFDict;
    parent.set(N('Resources'), shared);
    const form = context.register(
      context.stream('q 10 0 0 10 0 0 cm /Open Do Q', {
        Type: 'XObject',
        Subtype: 'Form',
        BBox: [0, 0, 600, 800],
      }),
    );
    (shared && (context.lookup(shared) as PDFDict).lookup(N('XObject'), PDFDict)).set(
      N('Fm'),
      form,
    );
    for (const p of [one, two]) p.node.delete(N('Resources'));
    one.node.set(N('Contents'), context.register(context.stream('/Secret Do')));
    two.node.set(N('Contents'), context.register(context.stream('/Fm Do BT /F1 9 Tf ET')));

    const out = await run(doc);
    const saved = await PDFDocument.load(out.bytes);
    const left = saved.getPage(1).node.Resources()?.lookup(N('XObject'), PDFDict).keys();
    // The form borrows the page's list, so the picture inside it stays.
    expect(left?.map(String).sort()).toEqual(['/Fm', '/Open']);
    expect(images(saved)).toBe(2);
    expect(await everything(out.bytes)).not.toContain('LEAK');
    expect(saved.getPage(1).node.Resources()?.lookup(N('Font'), PDFDict).keys()).toHaveLength(1);
  });

  it('stops instead of saving when a page that stays cannot be checked', async () => {
    const { doc, two } = await make();
    const odd = PDFRawStream.of(
      doc.context.obj({ Filter: 'Crypt' }) as PDFDict,
      new Uint8Array([1, 2]),
    );
    two.node.set(N('Contents'), doc.context.register(odd));
    await expect(run(doc)).rejects.toThrow(/could not be checked/);
  });

  it('refuses no boxes and files it cannot read', async () => {
    const { doc } = await make();
    await expect(run(doc, [])).rejects.toBeInstanceOf(RedactError);
    await expect(run(doc, [pic(9)])).rejects.toBeInstanceOf(RedactError);
    await expect(
      redactPdf({ name: 'a.pdf', bytes: new Uint8Array([1]), pictures: [pic(1)], boxes: 1 }),
    ).rejects.toThrow(/could not be read/);
  });
});
