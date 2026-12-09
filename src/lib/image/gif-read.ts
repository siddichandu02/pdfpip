// A tiny GIF reader for checking our own saved GIFs: canvas size, each
// frame's delay and the loop count, read from the blocks without decoding
// any pixels. The GIF tests use it to check what the writer saved.

/** What readGif finds in a GIF: canvas size, frame delays and loop count. */
export interface GifInfo {
  width: number;
  height: number;
  /** Delay of each frame, in ms. */
  delays: number[];
  /** NETSCAPE loop count (0 = forever), or null when there is none (plays once). */
  loops: number | null;
}

/** Read a GIF's size, frame delays and loop count, without decoding any pixels. */
export function readGif(bytes: Uint8Array): GifInfo {
  const at = (i: number) => bytes[i] ?? 0;
  const word = (i: number) => at(i) | (at(i + 1) << 8);
  const head = String.fromCharCode(...bytes.subarray(0, 6));
  if (head !== 'GIF89a' && head !== 'GIF87a') throw new Error('not a gif');
  const width = word(6);
  const height = word(8);
  let i = 13;
  if (at(10) & 0x80) i += 3 * (1 << ((at(10) & 7) + 1));
  const delays: number[] = [];
  let loops: number | null = null;
  let delay = 0;
  const skipBlocks = () => {
    while (i < bytes.length && at(i) !== 0) i += at(i) + 1;
    i += 1;
  };
  while (i < bytes.length) {
    const b = at(i);
    if (b === 0x3b) break;
    if (b === 0x21) {
      const label = at(i + 1);
      if (label === 0xf9) delay = word(i + 4) * 10;
      if (
        label === 0xff &&
        String.fromCharCode(...bytes.subarray(i + 3, i + 14)) === 'NETSCAPE2.0'
      ) {
        loops = word(i + 16);
      }
      i += 2;
      skipBlocks();
    } else if (b === 0x2c) {
      const flags = at(i + 9);
      i += 10;
      if (flags & 0x80) i += 3 * (1 << ((flags & 7) + 1));
      i += 1; // LZW minimum code size
      skipBlocks();
      delays.push(delay);
      delay = 0;
    } else {
      throw new Error('broken gif');
    }
  }
  return { width, height, delays, loops };
}
