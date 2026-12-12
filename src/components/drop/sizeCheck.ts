/*
 * Heads-ups for big files. Every tool works in the browser's memory, so a
 * pile that is fine on a laptop can be too much for a phone. Nothing is
 * refused here (the drop rules do that); this only says what to expect.
 */
import { formatBytes } from './validate';

const MB = 1024 * 1024;

/** "27 MB" with a no-break space, so a size never wraps across two lines. */
const size = (bytes: number) => formatBytes(bytes).replace(' ', '\u00a0');

/** Total bytes a tool can comfortably hold at once, by file kind and device memory (GB). */
export function memoryBudget(kind: 'pdf' | 'image', deviceMemory?: number): number {
  const base = kind === 'pdf' ? 400 : 300;
  if (deviceMemory === undefined) return base * MB;
  if (deviceMemory <= 2) return (base * MB) / 3;
  if (deviceMemory <= 4) return (base * MB * 2) / 3;
  return base * MB;
}

/** A single photo this large is usually 40+ megapixels once opened. */
export const HUGE_PHOTO = 25 * MB;

/** What the browser says about the device's memory, in GB (Chrome and Edge only). */
export function deviceMemory(): number | undefined {
  const value = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return typeof value === 'number' && value > 0 ? value : undefined;
}

/**
 * A plain heads-up when the files are big for this device, or null when they
 * are not. `memory` is the device memory in GB, if known.
 */
export function sizeHint(
  files: readonly { name: string; size: number }[],
  kind: 'pdf' | 'image',
  memory?: number,
): string | null {
  if (files.length === 0) return null;
  const total = files.reduce((sum, f) => sum + f.size, 0);
  const budget = memoryBudget(kind, memory);
  const low = memory !== undefined && memory <= 4;
  const device = low ? ` This device has about ${memory} GB of memory.` : '';
  if (files.length > 1 && total > budget) {
    return `That is ${size(total)} in all. If your browser runs out of memory, work through them in two or three smaller batches.${device}`;
  }
  const biggest = files.reduce((a, b) => (b.size > a.size ? b : a));
  if (biggest.size > budget) {
    return `${biggest.name} is ${size(biggest.size)}. It may take a while, and if your browser runs out of memory, a computer with more memory will cope better.${device}`;
  }
  if (kind === 'image' && biggest.size > HUGE_PHOTO) {
    return `${biggest.name} is a very large photo (${size(biggest.size)}). It may take longer than usual to open and save.`;
  }
  return null;
}
