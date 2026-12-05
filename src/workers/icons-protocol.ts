import type { IconLook, SiteInfo } from '../lib/image/favicon';
import type { PreparedRequest } from './usePreparedJob';
import type { WorkerReply } from './useWorkerJob';

export interface IconsSettings {
  look: IconLook;
  site: SiteInfo;
  /** Name of the zip, e.g. "moon-bakery-icons.zip". */
  name: string;
}

export type IconsRequest = PreparedRequest<IconsSettings>;

export type IconsStage = 'reading' | 'working' | 'packing';

export interface IconsDone {
  bytes: Uint8Array;
  name: string;
  /** Names of the files inside the zip. */
  files: string[];
  /** The 512 pixel icon on its own, to show on the done card. */
  preview: Uint8Array;
}

export type IconsReply = WorkerReply<IconsStage, IconsDone>;
