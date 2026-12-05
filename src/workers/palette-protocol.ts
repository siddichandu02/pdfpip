import type { Swatch } from '../lib/image/palette';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

export interface PaletteSettings {
  /** The palette as shown, in the order picked. */
  swatches: Swatch[];
  /** Name of the zip, e.g. "sunset-palette.zip". */
  name: string;
}

/** Only the first photo goes on the card; the palette itself was found on the page. */
export type PaletteRequest = PreparedRequest<PaletteSettings>;

export type PaletteStage = 'reading' | 'working' | 'packing';

export interface PaletteDone {
  bytes: Uint8Array;
  name: string;
  /** Names of the files inside the zip, card first. */
  files: string[];
  /** The palette card on its own, to show on the done card. */
  card: Uint8Array;
}

export type PaletteReply = WorkerReply<PaletteStage, PaletteDone>;
