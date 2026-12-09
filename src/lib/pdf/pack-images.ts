/*
 * Packs finished pictures for download: one picture as it is, several in a ZIP.
 */
import JSZip from 'jszip';

/** The wait screen's stages for PDF to images: reading, drawing pages, packing the files. */
export type ShotStage = 'reading' | 'working' | 'packing';

/** One drawn page, encoded as PNG or JPG, with its pixel size. */
export interface PageShot {
  name: string;
  bytes: Uint8Array;
  mime: string;
  width: number;
  height: number;
}

/**
 * What to save: a single picture, or a ZIP of them in page order, plus the
 * list of files inside for the done card.
 */
export interface PackedShots {
  bytes: Uint8Array;
  name: string;
  mime: string;
  files: { name: string; size: number; width: number; height: number }[];
}

/**
 * One picture comes back as it is; several go into a ZIP. Pictures are
 * already compressed, so the ZIP only stores them (fast, and no bigger).
 */
export async function packShots(
  shots: readonly PageShot[],
  zipName: string,
  onProgress: (p: { stage: ShotStage; progress: number }) => void,
): Promise<PackedShots> {
  if (shots.length === 0) throw new Error('no pages');
  const files = shots.map(({ name, bytes, width, height }) => ({
    name,
    size: bytes.byteLength,
    width,
    height,
  }));
  const only = shots.length === 1 ? shots[0] : undefined;
  if (only) {
    onProgress({ stage: 'packing', progress: 1 });
    return { bytes: only.bytes, name: only.name, mime: only.mime, files };
  }
  const zip = new JSZip();
  for (const s of shots) zip.file(s.name, s.bytes, { compression: 'STORE' });
  const bytes = await zip.generateAsync({ type: 'uint8array' }, ({ percent }) =>
    onProgress({ stage: 'packing', progress: (percent / 100) * 0.95 }),
  );
  onProgress({ stage: 'packing', progress: 1 });
  return { bytes, name: zipName, mime: 'application/zip', files };
}
