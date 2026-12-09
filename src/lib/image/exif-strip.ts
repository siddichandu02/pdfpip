// Remove hidden details from photos without touching a single pixel. JPEG,
// PNG and WebP are rewritten segment by segment; the picture data is copied
// byte for byte, so there is no quality loss and the file barely changes size.

/** The formats that can be cleaned without redrawing the picture. */
export type StripKind = 'jpeg' | 'png' | 'webp';

export class StripError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StripError';
  }
}

/** Which lossless rewriter fits these bytes, judged by the file's own signature. */
export function stripKind(bytes: Uint8Array): StripKind | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    return 'png';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp';
  return null;
}

/** A byte, or 0 past the end, so short files read as broken rather than crash. */
const byte = (bytes: Uint8Array, at: number): number => bytes[at] ?? 0;

function ascii(bytes: Uint8Array, at: number, length: number): string {
  let s = '';
  for (let i = at; i < at + length && i < bytes.length; i++)
    s += String.fromCharCode(byte(bytes, i));
  return s;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Strip a JPEG, PNG or WebP losslessly. */
export function stripImage(bytes: Uint8Array): Uint8Array {
  switch (stripKind(bytes)) {
    case 'jpeg':
      return stripJpeg(bytes);
    case 'png':
      return stripPng(bytes);
    case 'webp':
      return stripWebp(bytes);
    default:
      throw new StripError('not a JPEG, PNG or WebP');
  }
}

// ---------------------------------------------------------------- JPEG

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;

/**
 * Keep: JFIF (APP0), the colour profile (APP2 "ICC_PROFILE") and Adobe's
 * colour flag (APP14), which change how the picture looks. Drop: EXIF and
 * XMP (APP1), Photoshop and IPTC captions (APP13), maker blocks, other APP2
 * data (MPF points at hidden extra pictures) and comments.
 */
function keepJpegSegment(marker: number, data: Uint8Array): boolean {
  if (marker === 0xfe) return false; // comment
  if (marker < 0xe0 || marker > 0xef) return true; // tables, frame headers
  if (marker === 0xe0) return ascii(data, 0, 5) === 'JFIF\0' || ascii(data, 0, 5) === 'JFXX\0';
  if (marker === 0xe2) return ascii(data, 0, 12) === 'ICC_PROFILE\0';
  if (marker === 0xee) return ascii(data, 0, 5) === 'Adobe';
  return false;
}

/** The EXIF turn (1 to 8) of a JPEG, or 1 when it has none. */
export function jpegOrientation(bytes: Uint8Array): number {
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = byte(bytes, at + 1);
    if (marker === SOS || marker === EOI) break;
    const len = (byte(bytes, at + 2) << 8) | byte(bytes, at + 3);
    if (marker === 0xe1 && ascii(bytes, at + 4, 6) === 'Exif\0\0') {
      return tiffOrientation(bytes.subarray(at + 10, at + 2 + len));
    }
    at += 2 + len;
  }
  return 1;
}

function tiffOrientation(tiff: Uint8Array): number {
  if (tiff.length < 8) return 1;
  const le = tiff[0] === 0x49;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const u16 = (at: number) => view.getUint16(at, le);
  const ifd = view.getUint32(4, le);
  if (ifd + 2 > tiff.length) return 1;
  const count = u16(ifd);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > tiff.length) break;
    if (u16(entry) === 0x0112) {
      const value = u16(entry + 8);
      return value >= 1 && value <= 8 ? value : 1;
    }
  }
  return 1;
}

function hasJfif(bytes: Uint8Array): boolean {
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = byte(bytes, at + 1);
    if (marker === SOS || marker === EOI) break;
    const len = (byte(bytes, at + 2) << 8) | byte(bytes, at + 3);
    if (marker === 0xe0 && ascii(bytes, at + 4, 5) === 'JFIF\0') return true;
    at += 2 + len;
  }
  return false;
}

/** A tiny APP1 segment that holds nothing but the EXIF turn. */
export function orientationSegment(orientation: number): Uint8Array {
  const tiff = [
    0x4d,
    0x4d,
    0,
    42,
    0,
    0,
    0,
    8,
    // One entry: Orientation, SHORT, count 1, value.
    0,
    1,
    0x01,
    0x12,
    0,
    3,
    0,
    0,
    0,
    1,
    0,
    orientation,
    0,
    0,
    // No next IFD.
    0,
    0,
    0,
    0,
  ];
  const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const len = body.length + 2;
  return Uint8Array.from([0xff, 0xe1, len >>> 8, len & 255, ...body]);
}

/**
 * Walk the JPEG's segments, keeping only what the picture needs. Picture
 * data after each start-of-scan is copied as is up to the next real marker,
 * which also handles progressive JPEGs. Anything after the end marker
 * (hidden extra pictures, trailing junk) is left behind. A photo turned by
 * EXIF keeps just its turn, so it still shows upright.
 */
export function stripJpeg(bytes: Uint8Array): Uint8Array {
  if (bytes[0] !== 0xff || bytes[1] !== SOI) throw new StripError('not a JPEG');
  const orientation = jpegOrientation(bytes);
  // JFIF readers expect APP0 first, so the turn goes after it when there is one.
  const jfif = hasJfif(bytes);
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let turnWritten = orientation === 1;
  const writeTurn = () => {
    if (!turnWritten) parts.push(orientationSegment(orientation));
    turnWritten = true;
  };

  let at = 2;
  let ended = false;
  while (at < bytes.length) {
    if (bytes[at] !== 0xff) throw new StripError('broken JPEG');
    let marker = bytes[at + 1];
    // Fill bytes: any number of 0xFF before a marker.
    while (marker === 0xff) {
      at += 1;
      marker = bytes[at + 1];
    }
    if (marker === undefined) break;
    if (marker === EOI) {
      parts.push(Uint8Array.of(0xff, EOI));
      ended = true;
      break;
    }
    // Markers with no length: RSTn and TEM.
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      parts.push(bytes.subarray(at, at + 2));
      at += 2;
      continue;
    }
    if (at + 4 > bytes.length) throw new StripError('broken JPEG');
    const len = (byte(bytes, at + 2) << 8) | byte(bytes, at + 3);
    const end = at + 2 + len;
    if (len < 2 || end > bytes.length) throw new StripError('broken JPEG');
    const data = bytes.subarray(at + 4, end);
    const keep = keepJpegSegment(marker, data);
    const isJfif = keep && marker === 0xe0;
    if (!jfif) writeTurn();
    if (keep) parts.push(bytes.subarray(at, end));
    if (isJfif) writeTurn();
    at = end;

    if (marker === SOS) {
      // Copy the picture data up to the next marker that is not stuffing or a restart.
      let scan = at;
      for (; scan < bytes.length; scan++) {
        if (bytes[scan] !== 0xff || scan + 1 >= bytes.length) continue;
        const next = byte(bytes, scan + 1);
        if (next !== 0 && !(next >= 0xd0 && next <= 0xd7) && next !== 0xff) break;
      }
      parts.push(bytes.subarray(at, scan));
      at = scan;
    }
  }
  if (!ended) parts.push(Uint8Array.of(0xff, EOI));
  return concat(parts);
}

// ---------------------------------------------------------------- PNG

/** Text notes, the EXIF block and the last-edited time. Everything else is the picture. */
const PNG_DROP = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME', 'dSIG']);

export function stripPng(bytes: Uint8Array): Uint8Array {
  if (stripKind(bytes) !== 'png') throw new StripError('not a PNG');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let at = 8;
  while (at + 12 <= bytes.length) {
    const len = view.getUint32(at);
    const type = ascii(bytes, at + 4, 4);
    const end = at + 12 + len;
    if (end > bytes.length) throw new StripError('broken PNG');
    if (!PNG_DROP.has(type)) parts.push(bytes.subarray(at, end));
    at = end;
    if (type === 'IEND') break;
  }
  return concat(parts);
}

// ---------------------------------------------------------------- WebP

const VP8X_EXIF = 0x08;
const VP8X_XMP = 0x04;

export function stripWebp(bytes: Uint8Array): Uint8Array {
  if (stripKind(bytes) !== 'webp') throw new StripError('not a WebP');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Uint8Array[] = [];
  let at = 12;
  while (at + 8 <= bytes.length) {
    const fourcc = ascii(bytes, at, 4);
    const len = view.getUint32(at + 4, true);
    const end = at + 8 + len + (len & 1);
    if (at + 8 + len > bytes.length) throw new StripError('broken WebP');
    const chunk = bytes.slice(at, Math.min(end, bytes.length));
    if (fourcc === 'VP8X') chunk[8] = byte(chunk, 8) & ~(VP8X_EXIF | VP8X_XMP);
    if (fourcc !== 'EXIF' && fourcc !== 'XMP ') parts.push(chunk);
    at = end;
  }
  const body = concat(parts);
  const head = new Uint8Array(12);
  head.set(bytes.subarray(0, 12));
  new DataView(head.buffer).setUint32(4, body.length + 4, true);
  return concat([head, body]);
}
