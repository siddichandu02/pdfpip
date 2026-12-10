/*
 * Messages between the Colour palette tool and its worker
 * (palette.worker.ts). The page sends the first photo plus the palette as
 * picked on the page; the worker answers with progress through the real
 * stages and then a ZIP with the palette card and the colour files, or a
 * plain error. Types only, so the page and the worker agree on the shape
 * without importing each other's code.
 */
import type { Swatch } from '../lib/image/palette';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

/** The colours picked on the page and the name of the download. */
export interface PaletteSettings {
  /** The palette as shown, in the order picked. */
  swatches: Swatch[];
  /** Name of the zip, e.g. "sunset-palette.zip". */
  name: string;
}

/** Only the first photo goes on the card; the palette itself was found on the page. */
export type PaletteRequest = PreparedRequest<PaletteSettings>;

/** Stages the worker reports, in order. */
export type PaletteStage = 'reading' | 'working' | 'packing';

/** The ZIP with the palette card and colour files, and the card on its own. */
export interface PaletteDone {
  bytes: Uint8Array;
  name: string;
  /** Names of the files inside the zip, card first. */
  files: string[];
  /** The palette card on its own, to show on the done card. */
  card: Uint8Array;
}

/** Progress, the palette files or an error, as the worker sends them. */
export type PaletteReply = WorkerReply<PaletteStage, PaletteDone>;
