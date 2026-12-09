/*
 * Redact PDF: covered pages are turned into pictures with the black boxes
 * painted in, so the words under them are really gone, and everything that could
 * still repeat them (hidden copies, notes, scripts, unused fonts and images,
 * form fields under a box) is dropped from the file. Pages without boxes stay as
 * they are.
 */
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  decodePDFRawStream,
  type PDFContext,
  type PDFObject,
  type PDFPage,
} from 'pdf-lib';
import { redactName } from './redact-boxes';

/** The wait screen's stages: reading, covering pages, saving the PDF. */
export type RedactStage = 'reading' | 'working' | 'packing';

/** A progress report from the worker: the stage, and how far through it (0 to 1). */
export interface RedactProgress {
  stage: RedactStage;
  progress: number;
}

/** A covered page as a picture, black boxes already painted in. */
export interface PagePicture {
  /** 1-based. */
  page: number;
  /** JPEG. */
  bytes: Uint8Array;
  /** Shown size in points. */
  width: number;
  height: number;
}

/** What to save: the original file and the covered pages, already drawn as pictures. */
export interface RedactRequest {
  name: string;
  bytes: ArrayBuffer | Uint8Array;
  pictures: readonly PagePicture[];
  /** Black boxes in all, for the summary. */
  boxes: number;
}

/** The redacted PDF, which pages became pictures and how many boxes were drawn. */
export interface RedactResult {
  bytes: Uint8Array;
  name: string;
  /** Pages that became pictures. */
  pages: number[];
  boxes: number;
}

export class RedactError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RedactError';
  }
}

const N = PDFName.of;

/** What a document needs to show its pages. Everything else can repeat their words, so it goes. */
const CATALOG_KEYS = [
  'Type',
  'Version',
  'Pages',
  'PageLabels',
  'PageLayout',
  'ViewerPreferences',
  'Lang',
  'OCProperties',
  'OutputIntents',
  'AcroForm',
  'Names',
  'Dests',
];
/** Extras on the pages that stay: hidden copies, editor notes, scripts, tag numbers. */
const PAGE_EXTRAS = ['Metadata', 'PieceInfo', 'Thumb', 'B', 'AA', 'AF', 'StructParents'];
const RESOURCE_KINDS = [
  'XObject',
  'Font',
  'Pattern',
  'Properties',
  'ExtGState',
  'Shading',
  'ColorSpace',
];

const UNCHECKED =
  'One of the other pages could not be checked for leftovers, so nothing was saved. Cover something on that page too, or print the PDF to a new PDF first.';
const NOT_CLEAN = 'A covered page did not come out clean, so nothing was saved.';

async function open(name: string, bytes: ArrayBuffer | Uint8Array): Promise<PDFDocument> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    if (doc.getPageCount() === 0) throw new Error('no pages');
    return doc;
  } catch (err) {
    const locked = err instanceof Error && /encrypt/i.test(err.message);
    throw new RedactError(
      locked
        ? `${name} is password protected. Unlock it first, then try again.`
        : `${name} could not be read. It may be damaged or not really a PDF.`,
    );
  }
}

const latin1 = (bytes: Uint8Array) => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192)
    out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return out;
};

const unhash = (raw: string) =>
  raw.replace(/#([0-9a-f]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));

/** A name without its slash and with #xx undone, to compare with `namesIn`. */
const plain = (name: PDFName) => unhash(name.asString().replace(/^\//, ''));

/** Every /Name written in some streams. A stream that can't be read stops the save. */
function namesIn(streams: readonly PDFObject[]): Set<string> {
  const names = new Set<string>();
  for (const s of streams) {
    let text = '';
    try {
      if (s instanceof PDFRawStream) text = latin1(decodePDFRawStream(s).decode());
      else if (s instanceof PDFStream) text = latin1(s.getContents());
    } catch {
      throw new RedactError(UNCHECKED);
    }
    for (const [, raw = ''] of text.matchAll(/\/([^\s/[\]()<>{}%]+)/g)) names.add(unhash(raw));
  }
  return names;
}

const dictOf = (obj: PDFObject | undefined): PDFDict | undefined =>
  obj instanceof PDFDict ? obj : obj instanceof PDFStream ? obj.dict : undefined;

/** The little drawings a Type 3 font is made of. */
function glyphs(font: PDFDict | undefined): PDFStream[] {
  const procs = font?.lookup(N('CharProcs'));
  if (!(procs instanceof PDFDict)) return [];
  return procs
    .keys()
    .map((k) => procs.lookup(k))
    .filter((s): s is PDFStream => s instanceof PDFStream);
}

/** The drawing code inside something a page uses: a form, a pattern, a drawn font, a soft mask. */
function drawingsIn(kind: string, thing: PDFObject): { owner: PDFDict; code: PDFStream[] } | null {
  const dict = dictOf(thing);
  if (!dict) return null;
  if (kind === 'Font') {
    const code = glyphs(dict);
    return code.length ? { owner: dict, code } : null;
  }
  if (kind === 'ExtGState') {
    const group = dictOf(dict.lookup(N('SMask')))?.lookup(N('G'));
    return group instanceof PDFStream ? { owner: group.dict, code: [group] } : null;
  }
  const image = dict.lookup(N('Subtype')) === N('Image');
  return thing instanceof PDFStream && !image ? { owner: dict, code: [thing] } : null;
}

/**
 * A copy of `resources` with only what the drawing code really uses. Many PDFs
 * hand one shared list of pictures to every page, which would keep a covered
 * page's pictures in the file.
 */
function usedResources(
  context: PDFContext,
  resources: PDFDict,
  code: readonly PDFObject[],
  seen: Set<PDFDict>,
): PDFDict {
  const names = namesIn(code);
  const asked = new Set<PDFObject>();
  let again = true;
  while (again) {
    again = false;
    for (const kind of ['XObject', 'Pattern', 'Font', 'ExtGState']) {
      const list = resources.lookup(N(kind));
      if (!(list instanceof PDFDict)) continue;
      for (const key of list.keys()) {
        const thing = list.lookup(key);
        if (!thing || !names.has(plain(key)) || asked.has(thing)) continue;
        asked.add(thing);
        const inner = drawingsIn(kind, thing);
        if (!inner) continue;
        const own = inner.owner.lookup(N('Resources'));
        if (!(own instanceof PDFDict)) {
          // No list of its own: it borrows this one, so what it uses counts too.
          namesIn(inner.code).forEach((n) => names.add(n));
          again = true;
        } else if (!seen.has(inner.owner)) {
          seen.add(inner.owner);
          inner.owner.set(N('Resources'), usedResources(context, own, inner.code, seen));
        }
      }
    }
  }

  const copy = context.obj({});
  for (const key of resources.keys()) {
    const value = resources.get(key);
    const list = resources.lookup(key);
    if (!RESOURCE_KINDS.includes(plain(key)) || !(list instanceof PDFDict)) {
      if (value) copy.set(key, value);
      continue;
    }
    const kept = context.obj({});
    for (const name of list.keys()) {
      const item = list.get(name);
      if (item && names.has(plain(name))) kept.set(name, item);
    }
    copy.set(key, kept);
  }
  return copy;
}

function contentStreams(page: PDFPage): PDFObject[] {
  const contents = page.node.lookup(N('Contents'));
  if (contents instanceof PDFArray) {
    return Array.from({ length: contents.size() }, (_, i) => contents.lookup(i)).filter(
      (o): o is PDFObject => o !== undefined,
    );
  }
  return contents ? [contents] : [];
}

/** Take a form field's box off its field, and drop the field once it has no boxes left. */
function dropAnnotation(doc: PDFDocument, dict: PDFDict) {
  const popup = dict.get(N('Popup'));
  if (popup instanceof PDFRef) doc.context.delete(popup);
  // Deleted at the end: the lists above are searched through these refs.
  const gone: PDFRef[] = [];
  let child = dict;
  for (let depth = 0; depth < 20; depth++) {
    const ref = child.get(N('Parent'));
    const parent = child.lookup(N('Parent'));
    if (!(parent instanceof PDFDict)) break;
    const kids = parent.lookup(N('Kids'));
    if (!(kids instanceof PDFArray)) break;
    for (let i = kids.size() - 1; i >= 0; i--) if (kids.lookup(i) === child) kids.remove(i);
    if (kids.size() > 0) break;
    if (ref instanceof PDFRef) gone.push(ref);
    child = parent;
  }
  gone.forEach((ref) => doc.context.delete(ref));
}

const num = (v: number) => String(Math.round(v * 1000) / 1000);

/** Swap a page's whole content for one picture. Its place in the document stays. */
async function replacePage(doc: PDFDocument, page: PDFPage, pic: PagePicture) {
  const { node } = page;
  const annots = node.lookup(N('Annots'));
  // Each link, note and field box is deleted itself, so nothing that points to it keeps it alive.
  if (annots instanceof PDFArray) {
    for (let i = 0; i < annots.size(); i++) {
      const dict = annots.lookup(i);
      if (dict instanceof PDFDict) dropAnnotation(doc, dict);
      const ref = annots.get(i);
      if (ref instanceof PDFRef) doc.context.delete(ref);
    }
  }
  for (const key of node.keys()) {
    if (key !== N('Type') && key !== N('Parent')) node.delete(key);
  }
  const image = await doc.embedJpg(pic.bytes);
  const draw = doc.context.stream(`q ${num(pic.width)} 0 0 ${num(pic.height)} 0 0 cm /Page Do Q`);
  // Every one is set, or the page would inherit its parent's.
  node.set(N('MediaBox'), doc.context.obj([0, 0, pic.width, pic.height]));
  node.set(N('CropBox'), doc.context.obj([0, 0, pic.width, pic.height]));
  node.set(N('Rotate'), PDFNumber.of(0));
  node.set(N('Resources'), doc.context.obj({ XObject: { Page: image.ref } }));
  node.set(N('Contents'), doc.context.register(draw));
}

/** Forget fields that went with a covered page, and the XML copy of every answer. */
function tidyForm(doc: PDFDocument) {
  const form = doc.catalog.lookup(N('AcroForm'));
  if (!(form instanceof PDFDict)) return;
  for (const key of ['XFA', 'CO']) form.delete(N(key));
  const fields = form.lookup(N('Fields'));
  if (!(fields instanceof PDFArray)) return;
  for (let i = fields.size() - 1; i >= 0; i--) {
    if (!(fields.lookup(i) instanceof PDFDict)) fields.remove(i);
  }
  if (fields.size() === 0) doc.catalog.delete(N('AcroForm'));
}

/** Notes and fields on the pages that stay: no attached files, nothing unused in their looks. */
function tidyAnnotations(doc: PDFDocument, page: PDFPage, seen: Set<PDFDict>) {
  const annots = page.node.lookup(N('Annots'));
  if (!(annots instanceof PDFArray)) return;
  const visit = (obj: PDFObject | undefined) => {
    if (obj instanceof PDFStream) {
      const own = obj.dict.lookup(N('Resources'));
      if (!(own instanceof PDFDict) || seen.has(obj.dict)) return;
      seen.add(obj.dict);
      obj.dict.set(N('Resources'), usedResources(doc.context, own, [obj], seen));
    } else if (obj instanceof PDFDict) obj.keys().forEach((k) => visit(obj.lookup(k)));
  };
  for (let i = annots.size() - 1; i >= 0; i--) {
    const annot = annots.lookup(i);
    if (!(annot instanceof PDFDict)) continue;
    if (annot.lookup(N('Subtype')) === N('FileAttachment')) {
      const ref = annots.get(i);
      annots.remove(i);
      if (ref instanceof PDFRef) doc.context.delete(ref);
      continue;
    }
    for (const key of ['AA', 'AF']) annot.delete(N(key));
    visit(annot.lookup(N('AP')));
  }
}

/** Page list branches can hand resources down; every page has its own by now. */
function clearBranches(node: PDFDict, depth = 0) {
  if (depth > 50 || node.lookup(N('Type')) === N('Page')) return;
  for (const key of ['Resources', 'Metadata', 'PieceInfo']) node.delete(N(key));
  const kids = node.lookup(N('Kids'));
  if (!(kids instanceof PDFArray)) return;
  for (let i = 0; i < kids.size(); i++) {
    const kid = kids.lookup(i);
    if (kid instanceof PDFDict) clearBranches(kid, depth + 1);
  }
}

/** Keep only what shows pages: link targets stay, attached files and scripts go. */
function clearCatalog(doc: PDFDocument) {
  for (const key of doc.catalog.keys()) {
    if (!CATALOG_KEYS.includes(plain(key))) doc.catalog.delete(key);
  }
  const names = doc.catalog.lookup(N('Names'));
  const dests = names instanceof PDFDict ? names.get(N('Dests')) : undefined;
  doc.catalog.delete(N('Names'));
  if (dests) doc.catalog.set(N('Names'), doc.context.obj({ Dests: dests }));
  doc.context.trailerInfo.Info = undefined;
  doc.context.trailerInfo.ID = undefined;
}

/** Delete every object nothing points to any more. Saving alone would write them all out again. */
function sweep(doc: PDFDocument) {
  const { context } = doc;
  const root = context.trailerInfo.Root;
  const marked = new Set<PDFRef>();
  const todo: PDFObject[] = root ? [root] : [];
  while (todo.length) {
    const obj = todo.pop();
    if (obj instanceof PDFRef) {
      if (marked.has(obj)) continue;
      marked.add(obj);
      const target = context.lookup(obj);
      if (target) todo.push(target);
    } else if (obj instanceof PDFArray) {
      for (const item of obj.asArray()) todo.push(item);
    } else {
      for (const [, value] of dictOf(obj)?.entries() ?? []) todo.push(value);
    }
  }
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!marked.has(ref)) context.delete(ref);
  }
}

/** Open the saved copy and make sure each covered page is one picture and nothing else. */
async function check(bytes: Uint8Array, pictures: readonly PagePicture[]) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  for (const { page } of pictures) {
    const { node } = doc.getPage(page - 1);
    const resources = node.lookup(N('Resources'));
    const things = resources instanceof PDFDict ? resources.lookup(N('XObject')) : undefined;
    const clean =
      !node.has(N('Annots')) &&
      resources instanceof PDFDict &&
      resources.keys().length === 1 &&
      things instanceof PDFDict &&
      things.keys().length === 1;
    if (!clean) throw new RedactError(NOT_CLEAN);
  }
}

/**
 * Save a copy where each covered page is replaced by its picture. The old text,
 * pictures, links and fields of those pages are deleted from the file, along
 * with everything in the document that could repeat them: details, bookmarks,
 * reading tags, attachments and scripts. The other pages keep their text.
 */
export async function redactPdf(
  { name, bytes, pictures, boxes }: RedactRequest,
  onProgress: (p: RedactProgress) => void = () => {},
): Promise<RedactResult> {
  if (pictures.length === 0) throw new RedactError('Draw at least one box first.');
  onProgress({ stage: 'packing', progress: 0 });
  const doc = await open(name, bytes);
  const pages = doc.getPages();
  if (pictures.some((p) => !pages[p.page - 1])) throw new RedactError(NOT_CLEAN);
  const covered = new Set(pictures.map((p) => pages[p.page - 1]?.node));

  // The pages that stay come first: they need their inherited resources on
  // themselves before the branches above them are cleared.
  const seen = new Set<PDFDict>();
  for (const page of pages) {
    if (covered.has(page.node)) continue;
    for (const key of PAGE_EXTRAS) page.node.delete(N(key));
    const resources = page.node.Resources();
    if (resources) {
      const used = usedResources(doc.context, resources, contentStreams(page), seen);
      page.node.set(N('Resources'), used);
    }
    tidyAnnotations(doc, page, seen);
  }
  for (const [i, pic] of pictures.entries()) {
    const page = pages[pic.page - 1];
    if (page) await replacePage(doc, page, pic);
    onProgress({ stage: 'packing', progress: ((i + 1) / pictures.length) * 0.6 });
  }
  clearBranches(doc.catalog.Pages());
  tidyForm(doc);
  clearCatalog(doc);
  await doc.flush();
  sweep(doc);

  const out = await doc.save({ updateFieldAppearances: false, addDefaultPage: false });
  onProgress({ stage: 'packing', progress: 0.85 });
  await check(out, pictures);
  onProgress({ stage: 'packing', progress: 1 });
  const done = pictures.map((p) => p.page).sort((a, b) => a - b);
  return { bytes: out, name: redactName(name), pages: done, boxes };
}
