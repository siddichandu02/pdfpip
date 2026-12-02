import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRawStream,
  PDFString,
  decodePDFRawStream,
  degrees,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { FormError, fillForm, scanForm } from './fill-form';

/** A form with one of everything, on two pages (the second lies on its side). */
async function makeForm(prepare?: (doc: PDFDocument) => void) {
  const doc = await PDFDocument.create();
  const one = doc.addPage([400, 600]);
  const two = doc.addPage([400, 600]);
  two.setRotation(degrees(90));
  const form = doc.getForm();
  const name = form.createTextField('person.fullName');
  name.addToPage(one, { x: 40, y: 500, width: 200, height: 24 });
  name.setText('Old Name');
  name.acroField.dict.set(PDFName.of('TU'), PDFString.of('Your full name'));
  const note = form.createTextField('note');
  note.enableMultiline();
  note.addToPage(one, { x: 40, y: 300, width: 200, height: 80 });
  const zip = form.createTextField('zip_code');
  zip.setMaxLength(5);
  zip.addToPage(one, { x: 260, y: 500, width: 80, height: 24 });
  const agree = form.createCheckBox('agree');
  agree.enableRequired();
  agree.addToPage(one, { x: 40, y: 260, width: 16, height: 16 });
  const size = form.createRadioGroup('size');
  size.addOptionToPage('Small', one, { x: 40, y: 220, width: 16, height: 16 });
  size.addOptionToPage('Large', one, { x: 80, y: 220, width: 16, height: 16 });
  const state = form.createDropdown('state');
  state.addOptions(['Ohio', 'Texas']);
  state.addToPage(two, { x: 40, y: 500, width: 120, height: 24 });
  const opts = doc.context.obj([]) as PDFArray;
  for (const [code, words] of [
    ['OH', 'Ohio'],
    ['TX', 'Texas'],
  ] as const) {
    const pair = doc.context.obj([]) as PDFArray;
    pair.push(PDFString.of(code));
    pair.push(PDFString.of(words));
    opts.push(pair);
  }
  state.acroField.dict.set(PDFName.of('Opt'), opts);
  const pets = form.createOptionList('pets');
  pets.addOptions(['Cat', 'Dog', 'Fox']);
  pets.enableMultiselect();
  pets.addToPage(two, { x: 40, y: 400, width: 120, height: 60 });
  const id = form.createTextField('officeUse');
  id.setText('A-1');
  id.enableReadOnly();
  id.addToPage(two, { x: 40, y: 340, width: 120, height: 24 });
  const send = form.createButton('send');
  send.addToPage('Send', two, { x: 40, y: 100, width: 60, height: 20 });
  form.updateFieldAppearances();
  prepare?.(doc);
  return doc.save({ updateFieldAppearances: false });
}

const reopen = (bytes: Uint8Array) => PDFDocument.load(bytes, { updateMetadata: false });

/** Every drawing on a page: its page content plus the field drawings it uses. */
function drawn(doc: PDFDocument, page: number) {
  const node = doc.getPage(page).node;
  const contents = node.Contents();
  const streams =
    contents instanceof PDFArray
      ? Array.from({ length: contents.size() }, (_, i) => contents.lookup(i))
      : [contents];
  const inflate = (s: unknown) => {
    if (s instanceof PDFRawStream)
      return new TextDecoder('latin1').decode(decodePDFRawStream(s).decode());
    return '';
  };
  const xobjects = node.Resources()?.lookupMaybe(PDFName.of('XObject'), PDFDict);
  return {
    page: streams.map(inflate).join('\n'),
    fields: (xobjects?.values() ?? []).map((r) => inflate(doc.context.lookup(r))),
  };
}
const hex = (s: string) =>
  [...s].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join('');

describe('scanForm', () => {
  it('lists every field in reading order with its value and place', async () => {
    const scan = await scanForm('f.pdf', await makeForm());
    expect(scan.pages).toBe(2);
    expect(scan.fields.filter((f) => f.boxes[0]?.page === 1).map((f) => f.name)).toEqual([
      'person.fullName',
      'zip_code',
      'note',
      'agree',
      'size',
    ]);
    expect(scan.fields).toHaveLength(8);
    const by = Object.fromEntries(scan.fields.map((f) => [f.name, f]));
    expect(by['person.fullName']).toMatchObject({
      label: 'Your full name',
      value: 'Old Name',
      kind: 'text',
    });
    expect(by['person.fullName']?.boxes[0]?.x).toBeCloseTo(0.1, 1);
    expect(by.zip_code).toMatchObject({ label: 'Zip code', maxLength: 5 });
    expect(by.note?.multiline).toBe(true);
    expect(by.agree).toMatchObject({ kind: 'check', value: false, required: true });
    expect(by.size).toMatchObject({ kind: 'radio', value: '', options: ['Small', 'Large'] });
    expect(by.size?.boxes.map((b) => b.option)).toEqual(['Small', 'Large']);
    expect(by.state).toMatchObject({ kind: 'select', options: ['Ohio', 'Texas'] });
    expect(by.pets).toMatchObject({ kind: 'list', multi: true, options: ['Cat', 'Dog', 'Fox'] });
    expect(by.officeUse).toMatchObject({ readOnly: true, value: 'A-1' });
    // The second page lies on its side, so tall and wide swap.
    const box = by.state?.boxes[0];
    expect((box?.h ?? 0) / (box?.w ?? 1)).toBeGreaterThan(3);
  });

  it('finds nothing in a plain PDF, and says when a form is Adobe-only', async () => {
    const plain = await PDFDocument.create();
    plain.addPage();
    expect((await scanForm('p.pdf', await plain.save())).fields).toEqual([]);
    const bytes = await makeForm((doc) => {
      doc.catalog
        .lookup(PDFName.of('AcroForm'), PDFDict)
        .set(PDFName.of('XFA'), PDFHexString.fromText('x'));
    });
    const scan = await scanForm('x.pdf', bytes);
    expect(scan.xfa).toBe(true);
    expect(scan.fields).toHaveLength(8);
  });

  it('skips hidden fields', async () => {
    const bytes = await makeForm((doc) => {
      const w = doc.getForm().getTextField('note').acroField.getWidgets()[0];
      w?.dict.set(PDFName.of('F'), doc.context.obj(2));
    });
    const scan = await scanForm('f.pdf', bytes);
    expect(scan.fields.some((f) => f.name === 'note')).toBe(false);
  });

  it('explains files it cannot read', async () => {
    await expect(scanForm('x.pdf', new Uint8Array([1, 2]))).rejects.toThrow(FormError);
  });
});

const ANSWERS = {
  'person.fullName': 'Ana Núñez',
  note: 'First line\nSecond line',
  zip_code: '1234567',
  agree: true,
  size: 'Large',
  state: 'Texas',
  pets: ['Cat', 'Fox'],
  officeUse: 'hacked',
};

describe('fillForm', () => {
  it('writes every kind of answer and keeps the form fillable', async () => {
    const stages: string[] = [];
    const out = await fillForm(
      { name: 'f.pdf', bytes: await makeForm(), changes: ANSWERS, flatten: false },
      (p) => stages.push(p.stage),
    );
    expect(out).toMatchObject({ name: 'f-filled.pdf', changed: 7, flattened: false });
    expect([...new Set(stages)]).toEqual(['reading', 'working', 'packing']);
    const scan = await scanForm('f.pdf', out.bytes);
    expect(Object.fromEntries(scan.fields.map((f) => [f.name, f.value]))).toEqual({
      ...ANSWERS,
      zip_code: '12345',
      officeUse: 'A-1',
    });
    // Drop-downs store the form's own code, not the words on screen.
    const doc = await reopen(out.bytes);
    const v = doc.getForm().getDropdown('state').acroField.V();
    expect(v instanceof PDFHexString && v.decodeText()).toBe('TX');
  });

  it('clears answers', async () => {
    const first = await fillForm({
      name: 'f.pdf',
      bytes: await makeForm(),
      changes: ANSWERS,
      flatten: false,
    });
    const out = await fillForm({
      name: 'f.pdf',
      bytes: first.bytes,
      changes: { 'person.fullName': '', agree: false, size: '', state: '', pets: [] },
      flatten: false,
    });
    const scan = await scanForm('f.pdf', out.bytes);
    const by = Object.fromEntries(scan.fields.map((f) => [f.name, f.value]));
    expect(by).toMatchObject({
      'person.fullName': '',
      agree: false,
      size: '',
      state: '',
      pets: [],
    });
  });

  it('flattens: answers become page content and no field is left', async () => {
    const out = await fillForm({
      name: 'f.pdf',
      bytes: await makeForm(),
      changes: ANSWERS,
      flatten: true,
    });
    expect(out.flattened).toBe(true);
    const doc = await reopen(out.bytes);
    expect(doc.catalog.has(PDFName.of('AcroForm'))).toBe(false);
    expect(doc.getPage(0).node.Annots()).toBeUndefined();
    const one = drawn(doc, 0);
    expect(one.fields.join('')).toContain(hex('Ana N'));
    expect(one.fields.join('')).toContain(hex('Second line'));
    // Three texts, a tick and two radio buttons.
    expect(one.page.match(/\/Field\S* Do/g)).toHaveLength(6);
    const two = drawn(doc, 1);
    expect(two.fields.join('')).toContain(hex('Texas'));
    expect(two.fields.join('')).toContain(hex('A-1'));
    // Nothing in the file still carries a field value or widget.
    for (const [, obj] of doc.context.enumerateIndirectObjects()) {
      if (obj instanceof PDFDict) expect(obj.has(PDFName.of('FT'))).toBe(false);
    }
  });

  it('keeps short answers at a normal size and the form settings as they were', async () => {
    const bytes = await makeForm((doc) => {
      const dict = doc.getForm().getTextField('note').acroField.getWidgets()[0]?.dict;
      dict?.set(PDFName.of('DA'), PDFString.of('0 0 1 rg /Helv 0 Tf'));
    });
    const req = { name: 'f.pdf', bytes, changes: { note: 'Hi' } };
    const flat = await fillForm({ ...req, flatten: true });
    const look = drawn(await reopen(flat.bytes), 0).fields.find((f) => f.includes(hex('Hi')));
    expect(look).toMatch(/ 12 Tf/);
    expect(look).toContain('0 0 1 rg');
    const open = await reopen((await fillForm({ ...req, flatten: false })).bytes);
    const widget = open.getForm().getTextField('note').acroField.getWidgets()[0];
    expect(widget?.getDefaultAppearance()).toBe('0 0 1 rg /Helv 0 Tf');
    const long = await fillForm({ ...req, changes: { note: 'words '.repeat(150) }, flatten: true });
    const tight = drawn(await reopen(long.bytes), 0).fields.find((f) => f.includes(hex('words')));
    expect(Number(/ ([\d.]+) Tf/.exec(tight ?? '')?.[1])).toBeLessThan(10);
  });

  it('puts a flattened drawing exactly on the field rectangle', async () => {
    const bytes = await makeForm((doc) => {
      const w = doc.getForm().getTextField('note').acroField.getWidgets()[0];
      const ap = w?.dict.lookup(PDFName.of('AP'), PDFDict);
      ap?.set(
        PDFName.of('N'),
        doc.context.register(
          doc.context.stream('0 0 10 10 re f', {
            BBox: [0, 0, 10, 10],
            Matrix: [0, 1, -1, 0, 0, 0],
          }),
        ),
      );
      w?.dict.set(PDFName.of('Rect'), doc.context.obj([40, 300, 240, 380]));
    });
    const out = await fillForm({ name: 'f.pdf', bytes, changes: {}, flatten: true });
    expect(out.name).toBe('f-flat.pdf');
    // The turned box spans x -10..0, so it is scaled 20 x 8 and pushed back in.
    expect(drawn(await reopen(out.bytes), 0).page).toContain('20 0 0 8 240 300 cm');
  });

  it('keeps links and other notes when flattening', async () => {
    const bytes = await makeForm((doc) => {
      const link = doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 9, 9] });
      doc.getPage(0).node.Annots()?.push(doc.context.register(link));
    });
    const out = await fillForm({ name: 'f.pdf', bytes, changes: {}, flatten: true });
    expect((await reopen(out.bytes)).getPage(0).node.Annots()?.size()).toBe(1);
  });

  it('treats ticks with one name and different meanings as a group', async () => {
    const bytes = await makeForm((doc) => {
      const form = doc.getForm();
      const yes = form.createCheckBox('yn');
      const page = doc.getPage(0);
      yes.addToPage(page, { x: 10, y: 10, width: 10, height: 10 });
      yes.addToPage(page, { x: 30, y: 10, width: 10, height: 10 });
      const second = yes.acroField.getWidgets()[1];
      const n = second?.dict
        .lookup(PDFName.of('AP'), PDFDict)
        .lookup(PDFName.of('N'), PDFDict) as PDFDict;
      const on = n.get(PDFName.of('Yes'));
      n.delete(PDFName.of('Yes'));
      if (on) n.set(PDFName.of('No'), on);
    });
    const before = (await scanForm('f.pdf', bytes)).fields.find((f) => f.name === 'yn');
    expect(before).toMatchObject({ kind: 'radio', options: ['Yes', 'No'], value: '' });
    const out = await fillForm({ name: 'f.pdf', bytes, changes: { yn: 'No' }, flatten: false });
    const after = (await scanForm('f.pdf', out.bytes)).fields.find((f) => f.name === 'yn');
    expect(after?.value).toBe('No');
  });

  it('says which field has letters the font lacks, and leaves odd old values alone', async () => {
    const bytes = await makeForm((doc) => {
      const t = doc.getForm().getTextField('note');
      t.acroField.dict.set(PDFName.of('V'), PDFHexString.fromText('Привет'));
    });
    await expect(
      fillForm({ name: 'f.pdf', bytes, changes: { zip_code: 'Я' }, flatten: false }),
    ).rejects.toThrow(/Zip code/);
    const out = await fillForm({ name: 'f.pdf', bytes, changes: { agree: true }, flatten: true });
    expect(out.changed).toBe(1);
  });

  it('refuses a PDF without a form', async () => {
    const plain = await PDFDocument.create();
    plain.addPage();
    await expect(
      fillForm({ name: 'p.pdf', bytes: await plain.save(), changes: {}, flatten: true }),
    ).rejects.toThrow(/no form fields/);
  });
});
