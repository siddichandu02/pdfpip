// What a fillable form looks like to the page. Kept apart from the pdf-lib
// code so the page bundle stays light.
import { unsupportedChars } from './watermark-layout';

/** Text, one or more picked options, or a tick. */
export type FieldValue = string | string[] | boolean;

/** What sort of control a field is: a text box, a tick box, radio buttons, a drop-down or a list. */
export type FieldKind = 'text' | 'check' | 'radio' | 'select' | 'list';

/** One place on a page where a field shows, as shares of the shown page from its top left. */
export interface FieldBox {
  /** 1-based. */
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** For radio buttons: the option this box stands for. */
  option?: string;
}

/** One fillable field as the form panel shows it, with its current value and rules. */
export interface FormField {
  /** Full name inside the PDF; unique. */
  name: string;
  /** What people should read: the form's own tooltip, or a tidied name. */
  label: string;
  kind: FieldKind;
  value: FieldValue;
  options: string[];
  boxes: FieldBox[];
  readOnly: boolean;
  required: boolean;
  multiline: boolean;
  password: boolean;
  /** One letter per cell. */
  comb: boolean;
  maxLength: number | null;
  /** In points; 0 means "fit the box". */
  fontSize: number;
  /** A drop-down that also takes typed text. */
  editable: boolean;
  /** A list where several options can be picked. */
  multi: boolean;
}

/**
 * Everything `scanForm` learned about a PDF form: its fields, plus the
 * things the tool warns about (digital signatures, XFA, scripted totals).
 */
export interface FormScan {
  fields: FormField[];
  pages: number;
  /** Boxes for a digital signature, which this tool leaves alone. */
  signatures: number;
  /** True when someone already signed it digitally. */
  signed: boolean;
  /** An Adobe-only (XFA) form. */
  xfa: boolean;
  /** Has totals the form works out with its own script. */
  calculates: boolean;
}

/** Field values keyed by the field's full name, e.g. `{ "name": "Ada", "agree": true }`. */
export type FormValues = Record<string, FieldValue>;

export const valuesFrom = (fields: readonly FormField[]): FormValues =>
  Object.fromEntries(fields.map((f) => [f.name, f.value]));

export function isFilled(value: FieldValue | undefined): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  return Array.isArray(value) ? value.length > 0 : value === true;
}

const same = (a: FieldValue | undefined, b: FieldValue | undefined) =>
  JSON.stringify(a) === JSON.stringify(b);

/** Only the fields whose value differs from what the file holds. */
export function changedValues(fields: readonly FormField[], values: FormValues): FormValues {
  const out: FormValues = {};
  for (const f of fields) {
    const v = values[f.name];
    if (v !== undefined && !f.readOnly && !same(v, f.value)) out[f.name] = v;
  }
  return out;
}

/** Fields that can be filled in and are still empty, in reading order. */
export const emptyFields = (fields: readonly FormField[], values: FormValues) =>
  fields.filter((f) => !f.readOnly && !isFilled(values[f.name]));

/**
 * The field to jump to next: the first empty one after `current`, wrapping to
 * the top. Null when nothing is left.
 */
export function nextEmpty(
  fields: readonly FormField[],
  values: FormValues,
  current: string | null,
): FormField | null {
  const at = fields.findIndex((f) => f.name === current);
  const turned = [...fields.slice(at + 1), ...fields.slice(0, at + 1)];
  return turned.find((f) => !f.readOnly && !isFilled(values[f.name]) && f.name !== current) ?? null;
}

/** Characters typed into a field that the PDF's built-in font can't draw. */
export function badChars(value: FieldValue | undefined): string[] {
  return typeof value === 'string' ? unsupportedChars(value.replace(/[\r\n\t]/g, ' ')) : [];
}

/** "topmostSubform[0].Page1[0].firstName[0]" -> "First name". */
export function tidyName(name: string): string {
  const last = name.split('.').pop() ?? name;
  const words = last
    .replace(/\[\d+\]/g, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!words) return 'Field';
  const lower = /[a-z]/.test(words) ? words.toLowerCase() : words;
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** Top to bottom, left to right, boxes on about the same line counting as one row. */
export function readingOrder(fields: readonly FormField[]): FormField[] {
  const BAND = 0.012;
  const key = (f: FormField) => {
    const b = f.boxes[0];
    return b ? { page: b.page, row: Math.round((b.y + b.h / 2) / BAND), x: b.x } : null;
  };
  return [...fields].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    if (!ka || !kb) return ka ? -1 : kb ? 1 : 0;
    return ka.page - kb.page || ka.row - kb.row || ka.x - kb.x;
  });
}

/** "lease.pdf" -> "lease-filled.pdf", or "lease-flat.pdf" when nothing was typed. */
export function filledName(name: string, changed: number): string {
  const base = name.replace(/\.pdf$/i, '').trim() || 'document';
  return `${base}-${changed > 0 ? 'filled' : 'flat'}.pdf`;
}

/**
 * Text size in points for a box `height` points tall: the form's own size, or
 * one that suits the box when the form leaves it open (or asks for letters
 * taller than the box).
 */
export function textSize(own: number, height: number, multiline: boolean): number {
  if (own > 0 && own <= height) return multiline && own * 2 > height && own > 14 ? 12 : own;
  return multiline ? Math.min(12, height * 0.8) : Math.min(14, height * 0.66);
}

/** Where a rectangle on the page lands on screen, given the page's own turn. */
export function shownBox(
  rect: { x: number; y: number; width: number; height: number },
  crop: { x: number; y: number; width: number; height: number },
  rotation: number,
): { x: number; y: number; w: number; h: number } {
  const x = (rect.x - crop.x) / crop.width;
  const y = (rect.y - crop.y) / crop.height;
  const w = rect.width / crop.width;
  const h = rect.height / crop.height;
  switch (((rotation % 360) + 360) % 360) {
    case 90:
      return { x: y, y: x, w: h, h: w };
    case 180:
      return { x: 1 - x - w, y, w, h };
    case 270:
      return { x: 1 - y - h, y: 1 - x - w, w: h, h: w };
    default:
      return { x, y: 1 - y - h, w, h };
  }
}
