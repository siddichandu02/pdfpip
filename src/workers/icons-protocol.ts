/*
 * Messages between the Favicon maker tool and its worker (icons.worker.ts).
 * The page sends the decoded logo plus the icon look and the site's name and
 * theme colour; the worker answers with progress through the real stages and
 * then a ZIP of icons and the manifest, with the 512 pixel icon for the done
 * card, or a plain error. Types only, so the page and the worker agree on
 * the shape without importing each other's code.
 */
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
