/*
 * Fill PDF forms: reads a PDF's form fields (text, checkboxes, radio groups,
 * lists) for the form editor, then writes the person's answers back, with an
 * option to flatten the form so the answers can no longer be changed.
 */
import {
  PDFArray,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFDropdown,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFOptionList,
  PDFRadioGroup,
  PDFRef,
  PDFSignature,
  PDFStream,
  PDFString,
  PDFTextField,
  StandardFonts,
  concatTransformationMatrix,
  drawObject,
  popGraphicsState,
  pushGraphicsState,
  type PDFField,
  type PDFFont,
  type PDFObject,
  type PDFPage,
} from 'pdf-lib';
import {
  badChars,
  filledName,
  readingOrder,
  shownBox,
  textSize,
  tidyName,
  type FieldBox,
  type FieldKind,
  type FieldValue,
  type FormField,
  type FormScan,
  type FormValues,
} from './form-fields';

/** The wait screen's stages: reading the form, filling it in, saving the file. */
export type FormStage = 'reading' | 'working' | 'packing';

/** A progress report from the worker: the stage, and how far through it (0 to 1). */
export interface FormProgress {
  stage: FormStage;
  progress: number;
}

/** What to fill in: the original file, the changed values and whether to flatten. */
export interface FillRequest {
  name: string;
  bytes: ArrayBuffer | Uint8Array;
  /** New values by field name; fields left out keep what they have. */
  changes: FormValues;
  /** Turn every field into plain page content. */
  flatten: boolean;
}

/** The filled-in PDF, with how many fields changed and whether it was flattened. */
export interface FillResult {
  bytes: Uint8Array;
  name: string;
  /** Fields whose value changed. */
  changed: number;
  flattened: boolean;
}

export class FormError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FormError';
  }
}

const N = PDFName.of;
type ChoiceField = PDFDropdown | PDFOptionList;
type Widget = ReturnType<PDFCheckBox['acroField']['getWidgets']>[number];

async function open(name: string, bytes: ArrayBuffer | Uint8Array): Promise<PDFDocument> {
  try {
    const doc = await PDFDocument.load(bytes);
    if (doc.getPageCount() === 0) throw new Error('no pages');
    return doc;
  } catch (err) {
    const locked = err instanceof Error && /encrypt/i.test(err.message);
    throw new FormError(
      locked
        ? `${name} is password protected. Unlock it first, then try again.`
        : `${name} could not be read. It may be damaged or not really a PDF.`,
    );
  }
}

/** The form's own dictionary, without pdf-lib's habit of making one. */
function acroForm(doc: PDFDocument): PDFDict | undefined {
  return doc.catalog.lookupMaybe(N('AcroForm'), PDFDict);
}

const decode = (v: PDFObject | undefined): string => {
  if (v instanceof PDFString || v instanceof PDFHexString) return v.decodeText().replace(/\0/g, '');
  return v instanceof PDFName ? v.decodeText() : '';
};

/** Which page each field box sits on, found through the pages themselves. */
function boxPages(doc: PDFDocument): Map<PDFDict, number> {
  const map = new Map<PDFDict, number>();
  doc.getPages().forEach((page, i) => {
    const annots = page.node.Annots();
    for (let a = 0; a < (annots?.size() ?? 0); a++) {
      const dict = annots?.lookupMaybe(a, PDFDict);
      if (dict) map.set(dict, i);
    }
  });
  return map;
}

function widgetsOf(field: PDFField): Widget[] {
  return (field.acroField as PDFCheckBox['acroField']).getWidgets();
}

const HIDDEN = 2;
const NO_VIEW = 32;
const PRINT = 4;
const flagsOf = (dict: PDFDict) => dict.lookupMaybe(N('F'), PDFNumber)?.asNumber() ?? 0;
const unseen = (dict: PDFDict) => (flagsOf(dict) & (HIDDEN | NO_VIEW)) !== 0;

/** The option each box of a radio group stands for. */
function boxOptions(field: PDFRadioGroup | PDFCheckBox): string[] {
  const widgets = widgetsOf(field);
  const names = widgets.map((w) => w.getOnValue()?.decodeText() ?? '');
  const raw = field.acroField.getInheritableAttribute(N('Opt'));
  const opt = raw instanceof PDFRef ? field.doc.context.lookup(raw) : raw;
  if (!(opt instanceof PDFArray) || opt.size() !== widgets.length) return names;
  return widgets.map((_, i) => decode(opt.lookup(i)) || (names[i] ?? ''));
}

/** Tick boxes that share a name but mean different things act as a group. */
function isGroup(field: PDFField): field is PDFRadioGroup | PDFCheckBox {
  if (field instanceof PDFRadioGroup) return true;
  return field instanceof PDFCheckBox && new Set(boxOptions(field)).size > 1;
}

function picked(field: PDFRadioGroup | PDFCheckBox): string {
  const on = field.acroField.getValue().decodeText();
  if (on === 'Off') return '';
  const widgets = widgetsOf(field);
  const options = boxOptions(field);
  const at = widgets.findIndex((w) => w.getOnValue()?.decodeText() === on);
  return (at >= 0 && options[at]) || '';
}

/** What a drop-down or list stores for each option it shows. */
const choices = (field: ChoiceField) =>
  field.acroField.getOptions().map(({ value, display }) => {
    const v = decode(value);
    return { value: v, display: decode(display) || v };
  });

function chosen(field: ChoiceField): string[] {
  const all = choices(field);
  return field.acroField
    .getValues()
    .map(decode)
    .filter(Boolean)
    .map((v) => all.find((o) => o.value === v)?.display ?? v);
}

function fontSizeOf(field: PDFField): number {
  const da =
    widgetsOf(field)[0]?.getDefaultAppearance() ?? field.acroField.getDefaultAppearance() ?? '';
  const size = Number(/([\d.]+)\s+Tf/.exec(da)?.[1] ?? 0);
  return Number.isFinite(size) ? size : 0;
}

function kindOf(field: PDFField): FieldKind | null {
  if (field instanceof PDFTextField) return 'text';
  if (isGroup(field)) return 'radio';
  if (field instanceof PDFCheckBox) return 'check';
  if (field instanceof PDFDropdown) return 'select';
  return field instanceof PDFOptionList ? 'list' : null;
}

function valueOf(field: PDFField): FieldValue {
  if (field instanceof PDFTextField) {
    try {
      return field.getText() ?? '';
    } catch {
      // Rich text: the plain copy is enough to show and keep.
      return decode(field.acroField.V());
    }
  }
  if (isGroup(field)) return picked(field);
  if (field instanceof PDFCheckBox) return field.isChecked();
  if (field instanceof PDFDropdown) return chosen(field)[0] ?? '';
  return field instanceof PDFOptionList ? chosen(field) : '';
}

function describe(field: PDFField, pageOf: Map<PDFDict, number>, pages: PDFPage[]) {
  const kind = kindOf(field);
  if (!kind) return null;
  const options = isGroup(field) ? boxOptions(field) : [];
  const boxes: FieldBox[] = [];
  widgetsOf(field).forEach((widget, i) => {
    const at = pageOf.get(widget.dict);
    const page = at === undefined ? undefined : pages[at];
    if (at === undefined || !page || unseen(widget.dict)) return;
    const box = shownBox(widget.getRectangle(), page.getCropBox(), page.getRotation().angle);
    if (!(box.w > 0 && box.h > 0)) return;
    boxes.push({ page: at + 1, ...box, ...(isGroup(field) ? { option: options[i] } : {}) });
  });
  if (boxes.length === 0) return null;
  const text = field instanceof PDFTextField ? field : null;
  const drop = field instanceof PDFDropdown ? field : null;
  const list = field instanceof PDFOptionList ? field : null;
  const name = field.getName();
  const out: FormField = {
    name,
    label: decode(field.acroField.dict.lookup(N('TU'))).trim() || tidyName(name),
    kind,
    value: valueOf(field),
    options:
      drop || list
        ? choices((drop ?? list) as ChoiceField).map((o) => o.display)
        : [...new Set(options)].filter(Boolean),
    boxes,
    readOnly: field.isReadOnly(),
    required: field.isRequired(),
    multiline: text?.isMultiline() ?? false,
    password: text?.isPassword() ?? false,
    comb: text?.isCombed() ?? false,
    maxLength: text?.getMaxLength() ?? null,
    fontSize: fontSizeOf(field),
    editable: drop?.isEditable() ?? false,
    multi: list?.isMultiselect() ?? false,
  };
  return out;
}

/** Look through a PDF for fields that can be filled in. */
export async function scanForm(name: string, bytes: ArrayBuffer | Uint8Array): Promise<FormScan> {
  const doc = await open(name, bytes);
  const pages = doc.getPages();
  const scan: FormScan = {
    fields: [],
    pages: pages.length,
    signatures: 0,
    signed: false,
    xfa: false,
    calculates: false,
  };
  const dict = acroForm(doc);
  if (!dict) return scan;
  scan.xfa = dict.has(N('XFA'));
  scan.calculates = (dict.lookupMaybe(N('CO'), PDFArray)?.size() ?? 0) > 0;
  if (scan.xfa) dict.delete(N('XFA'));
  const pageOf = boxPages(doc);
  const seen = new Set<string>();
  for (const field of doc.getForm().getFields()) {
    if (field instanceof PDFSignature) {
      scan.signatures += 1;
      scan.signed ||= field.acroField.V() !== undefined;
      continue;
    }
    if (seen.has(field.getName())) continue;
    let found: FormField | null = null;
    try {
      found = describe(field, pageOf, pages);
    } catch {
      // One odd field must not hide the rest of the form.
    }
    if (!found) continue;
    seen.add(found.name);
    scan.fields.push(found);
  }
  scan.fields = readingOrder(scan.fields);
  return scan;
}

function pickOption(field: PDFRadioGroup | PDFCheckBox, option: string) {
  const options = boxOptions(field);
  let on: PDFName = N('Off');
  widgetsOf(field).forEach((widget, i) => {
    const mine = option && options[i] === option ? widget.getOnValue() : undefined;
    widget.setAppearanceState(mine ?? N('Off'));
    if (mine && on === N('Off')) on = mine;
  });
  field.acroField.dict.set(N('V'), on);
}

function writeChoice(field: ChoiceField, value: string[], font: PDFFont) {
  if (value.length) (field as PDFOptionList).select(value);
  else field.clear();
  field.updateAppearances(font);
  // pdf-lib stores the words on screen; the form may want its own code for them.
  const all = choices(field);
  const codes = value.map((v) =>
    PDFHexString.fromText(all.find((o) => o.display === v)?.value ?? v),
  );
  if (codes.length) {
    field.acroField.dict.set(
      N('V'),
      codes.length === 1 && codes[0] ? codes[0] : field.doc.context.obj(codes),
    );
  }
}

const PAD = 4;

/** Lines `text` takes in a box `width` points wide. */
function lineCount(text: string, font: PDFFont, size: number, width: number): number {
  return text.split(/\r\n|\r|\n/).reduce((sum, line) => {
    let used = 0;
    let lines = 1;
    for (const word of line.split(' ')) {
      const w = font.widthOfTextAtSize(`${word} `, size);
      if (used > 0 && used + w > width) {
        lines += 1;
        used = 0;
      }
      used += w;
    }
    return sum + lines;
  }, 0);
}

/**
 * Draw the new text at a size that fits. Left alone, pdf-lib blows short text
 * up until it fills the whole box. The form's own text settings are put back
 * afterwards, so other readers still follow them.
 */
function drawText(field: PDFTextField, text: string, font: PDFFont) {
  const multiline = field.isMultiline();
  const kept: [PDFDict, PDFObject][] = [];
  const own = field.acroField.dict.get(N('DA'));
  if (own) kept.push([field.acroField.dict, own]);
  const wholeForm = field.acroField.getInheritableAttribute(N('DA'));
  for (const widget of widgetsOf(field)) {
    const mine = widget.dict.get(N('DA'));
    if (mine && widget.dict !== field.acroField.dict) kept.push([widget.dict, mine]);
    const da =
      widget.getDefaultAppearance() ?? (decode(wholeForm as PDFObject) || '0 g /Helv 0 Tf');
    const asked = Number(/([\d.]+)\s+Tf/.exec(da)?.[1] ?? 0);
    const { width, height } = widget.getRectangle();
    let size = textSize(asked, height, multiline);
    const fits = () =>
      multiline
        ? lineCount(text, font, size, width - PAD * 2) * size * 1.2 <= height - PAD
        : font.widthOfTextAtSize(text.replace(/[\r\n\t]/g, ' '), size) <= width - PAD;
    if (size !== asked && !field.isCombed()) while (size > 4 && !fits()) size -= 0.5;
    const sized = /[\d.]+\s+Tf/.test(da)
      ? da.replace(/[\d.]+(\s+Tf)/, `${size}$1`)
      : `${da} /Helv ${size} Tf`;
    widget.setDefaultAppearance(sized);
  }
  field.updateAppearances(font);
  for (const widget of widgetsOf(field)) widget.dict.delete(N('DA'));
  for (const [dict, da] of kept) dict.set(N('DA'), da);
  if (!own && !wholeForm && kept.length === 0)
    field.acroField.setDefaultAppearance('0 g /Helv 0 Tf');
}

function write(field: PDFField, value: FieldValue, font: PDFFont) {
  if (field instanceof PDFTextField) {
    let text = typeof value === 'string' ? value : '';
    const max = field.getMaxLength();
    if (max !== undefined) text = text.slice(0, max);
    if (field.isRichFormatted()) field.disableRichFormatting();
    field.setText(text || undefined);
    drawText(field, text, font);
  } else if (isGroup(field)) {
    pickOption(field, typeof value === 'string' ? value : '');
  } else if (field instanceof PDFCheckBox) {
    if (value === true) field.check();
    else field.uncheck();
    if (field.needsAppearancesUpdate()) field.defaultUpdateAppearances();
  } else if (field instanceof PDFDropdown) {
    writeChoice(field, typeof value === 'string' && value ? [value] : [], font);
  } else if (field instanceof PDFOptionList) {
    writeChoice(field, Array.isArray(value) ? value : [], font);
  }
}

/** The drawing a field box shows right now. */
function looksLike(dict: PDFDict, doc: PDFDocument): { ref: PDFRef; stream: PDFStream } | null {
  let n = dict.lookupMaybe(N('AP'), PDFDict)?.get(N('N'));
  const looked = n instanceof PDFRef ? doc.context.lookup(n) : n;
  if (looked instanceof PDFDict) {
    const state = dict.lookupMaybe(N('AS'), PDFName);
    n = state ? looked.get(state) : undefined;
  }
  if (!(n instanceof PDFRef)) return null;
  const stream = doc.context.lookup(n);
  return stream instanceof PDFStream ? { ref: n, stream } : null;
}

const numbers = (dict: PDFDict, key: string, length: number): number[] | null => {
  const list = dict.lookupMaybe(N(key), PDFArray);
  if (!list || list.size() < length) return null;
  const out = Array.from({ length }, (_, i) => list.lookupMaybe(i, PDFNumber)?.asNumber() ?? NaN);
  return out.every(Number.isFinite) ? out : null;
};

/**
 * Where the drawing goes: its own box, after its own matrix, is stretched to
 * the field's rectangle (PDF spec, "appearance streams").
 */
function placement(dict: PDFDict, stream: PDFStream): number[] | null {
  const rect = numbers(dict, 'Rect', 4);
  const box = numbers(stream.dict, 'BBox', 4);
  if (!rect || !box) return null;
  const [a, b, c, d, e, f] = (numbers(stream.dict, 'Matrix', 6) ?? [1, 0, 0, 1, 0, 0]) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const [x0, y0, x1, y1] = box as [number, number, number, number];
  const xs = [x0, x1].flatMap((x) => [y0, y1].map((y) => a * x + c * y + e));
  const ys = [x0, x1].flatMap((x) => [y0, y1].map((y) => b * x + d * y + f));
  const left = Math.min(...xs);
  const low = Math.min(...ys);
  const w = Math.max(...xs) - left;
  const h = Math.max(...ys) - low;
  if (!(w > 0 && h > 0)) return null;
  const [rx0, ry0, rx1, ry1] = rect as [number, number, number, number];
  const sx = Math.abs(rx1 - rx0) / w;
  const sy = Math.abs(ry1 - ry0) / h;
  return [sx, 0, 0, sy, Math.min(rx0, rx1) - left * sx, Math.min(ry0, ry1) - low * sy];
}

/** True for push buttons, which only belong on paper when marked for print. */
function isButton(dict: PDFDict): boolean {
  let at: PDFDict | undefined = dict;
  let type = '';
  let flags: number | undefined;
  for (let depth = 0; at && depth < 12; depth++) {
    type ||= at.lookupMaybe(N('FT'), PDFName)?.decodeText() ?? '';
    flags ??= at.lookupMaybe(N('Ff'), PDFNumber)?.asNumber();
    at = at.lookupMaybe(N('Parent'), PDFDict);
  }
  return type === 'Btn' && ((flags ?? 0) & (1 << 16)) !== 0;
}

/** Draw every field box of a page into the page and take the boxes off. */
function flattenPage(page: PDFPage, doc: PDFDocument) {
  const annots = page.node.Annots();
  if (!annots) return;
  const keep: PDFObject[] = [];
  for (let i = 0; i < annots.size(); i++) {
    const entry = annots.get(i);
    const dict = annots.lookupMaybe(i, PDFDict);
    if (dict?.lookupMaybe(N('Subtype'), PDFName) !== N('Widget')) {
      keep.push(entry);
      continue;
    }
    const printed = !isButton(dict) || (flagsOf(dict) & PRINT) !== 0;
    const look = !unseen(dict) && printed ? looksLike(dict, doc) : null;
    const matrix = look ? placement(dict, look.stream) : null;
    if (look && matrix) {
      look.stream.dict.set(N('Type'), N('XObject'));
      look.stream.dict.set(N('Subtype'), N('Form'));
      const key = page.node.newXObject('Field', look.ref);
      const [a, b, c, d, e, f] = matrix as [number, number, number, number, number, number];
      page.pushOperators(
        pushGraphicsState(),
        concatTransformationMatrix(a, b, c, d, e, f),
        drawObject(key),
        popGraphicsState(),
      );
    }
    if (entry instanceof PDFRef) doc.context.delete(entry);
  }
  if (keep.length) page.node.set(N('Annots'), doc.context.obj(keep));
  else page.node.delete(N('Annots'));
}

/** Write the new values, then keep the form fillable or lock the answers in. */
export async function fillForm(
  { name, bytes, changes, flatten }: FillRequest,
  onProgress: (p: FormProgress) => void = () => {},
): Promise<FillResult> {
  onProgress({ stage: 'reading', progress: 0 });
  const doc = await open(name, bytes);
  const dict = acroForm(doc);
  if (!dict) throw new FormError(`${name} has no form fields to fill in.`);
  // Adobe-only layout data would show the old answers over the new ones.
  dict.delete(N('XFA'));
  const form = doc.getForm();
  const fields = form.getFields();
  onProgress({ stage: 'reading', progress: 1 });

  onProgress({ stage: 'working', progress: 0 });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  let changed = 0;
  fields.forEach((field, i) => {
    const label = field.getName();
    const value = Object.hasOwn(changes, label) ? changes[label] : undefined;
    if (value !== undefined && !field.isReadOnly()) {
      if (badChars(value).length)
        throw new FormError(
          `"${tidyName(label)}" has letters this form's font can't write: ${badChars(value).join(' ')}`,
        );
      write(field, value, font);
      changed += 1;
    } else if (flatten && !(field instanceof PDFSignature)) {
      // Fields the form never drew itself still need to show once locked in.
      try {
        if (field.needsAppearancesUpdate()) field.defaultUpdateAppearances(font);
      } catch {
        // Keeps whatever drawing it has.
      }
    }
    onProgress({ stage: 'working', progress: (i + 1) / (fields.length + 1) });
  });

  if (flatten) {
    doc.getPages().forEach((page) => flattenPage(page, doc));
    for (const { acroField } of fields) doc.context.delete(acroField.ref);
    const ref = doc.catalog.get(N('AcroForm'));
    if (ref instanceof PDFRef) doc.context.delete(ref);
    doc.catalog.delete(N('AcroForm'));
  }
  onProgress({ stage: 'working', progress: 1 });

  onProgress({ stage: 'packing', progress: 0 });
  const saved = await doc.save({ updateFieldAppearances: false });
  onProgress({ stage: 'packing', progress: 1 });
  return { bytes: saved, name: filledName(name, changed), changed, flattened: flatten };
}
