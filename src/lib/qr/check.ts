import jsQR from 'jsqr';

/** A picture of the code, four bytes per pixel. */
export interface Shot {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Scan the picture the way a phone would and see if the same words come back. */
export function scansAs(shot: Shot, text: string): boolean {
  try {
    const found = jsQR(shot.data, shot.width, shot.height, { inversionAttempts: 'attemptBoth' });
    if (!found) return false;
    if (found.data === text) return true;
    // Compare the raw bytes too: they are what a phone decodes.
    return new TextDecoder().decode(new Uint8Array(found.binaryData)) === text;
  } catch {
    return false;
  }
}
