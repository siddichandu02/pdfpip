// A small PNG writer for RGBA pixels, so workers can save pictures without a
// canvas. Squeezing uses the browser's own CompressionStream (zlib format).

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++)
    c = (CRC_TABLE[(c ^ (bytes[i] ?? 0)) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

async function deflate(raw: Uint8Array): Promise<Uint8Array> {
  const squeeze = new CompressionStream('deflate');
  const writer = squeeze.writable.getWriter();
  void writer.write(raw as BufferSource).then(() => writer.close());
  const reader = squeeze.readable.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const part = value as Uint8Array;
    parts.push(part);
    total += part.length;
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

/**
 * Save RGBA pixels as a PNG. Opaque images drop the alpha channel to stay
 * smaller. Each row uses the "up" filter, which suits photos and flat art.
 */
export async function encodePng(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  alpha = true,
): Promise<Uint8Array> {
  const channels = alpha ? 4 : 3;
  const row = width * channels;
  const raw = new Uint8Array((row + 1) * height);
  let prev = new Uint8Array(row);
  for (let y = 0; y < height; y++) {
    const line = new Uint8Array(row);
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      for (let c = 0; c < channels; c++) line[x * channels + c] = rgba[from + c] ?? 0;
    }
    const at = y * (row + 1);
    raw[at] = 2; // up
    for (let i = 0; i < row; i++) raw[at + 1 + i] = ((line[i] ?? 0) - (prev[i] ?? 0)) & 255;
    prev = line;
  }
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = 8; // bits per channel
  header[9] = alpha ? 6 : 2; // RGBA or RGB
  const parts = [
    Uint8Array.from(SIGNATURE),
    chunk('IHDR', header),
    chunk('IDAT', await deflate(raw)),
    chunk('IEND', new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
