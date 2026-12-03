import qrcode from 'qrcode-generator';

/** A QR code as a grid: which of the `size` x `size` modules are dark. */
export interface QrGrid {
  size: number;
  dark: (row: number, col: number) => boolean;
}

/**
 * M survives about 15% damage, plenty on a screen or a flyer. With a logo
 * over the middle the code needs the strongest level, about 30%.
 */
export type QrLevel = 'M' | 'H';

/** Empty modules every reader expects around a code. */
export const QUIET = 4;

/** The smallest grid that holds `text`, or null when it does not fit in any. */
export function makeGrid(text: string, level: QrLevel): QrGrid | null {
  try {
    const code = qrcode(0, level);
    // One char per UTF-8 byte, so accents and other scripts survive.
    const bytes = new TextEncoder().encode(text);
    let raw = '';
    for (const b of bytes) raw += String.fromCharCode(b);
    code.addData(raw, 'Byte');
    code.make();
    return { size: code.getModuleCount(), dark: (r, c) => code.isDark(r, c) };
  } catch {
    return null;
  }
}

/** The smallest side in cm to print at: half a millimetre per module, never under 2 cm. */
export const printCm = (size: number) => Math.max(2, Math.ceil(((size + QUIET * 2) * 0.5) / 5) / 2);
