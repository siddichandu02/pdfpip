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

/** How the icons look and what the site is called. */
export interface IconsSettings {
  look: IconLook;
  site: SiteInfo;
  /** Name of the zip, e.g. "moon-bakery-icons.zip". */
  name: string;
}

/** The source picture as a file, plus the settings. */
export type IconsRequest = PreparedRequest<IconsSettings>;

/** Stages the worker reports, in order. */
export type IconsStage = 'reading' | 'working' | 'packing';

/** The ZIP of icons, its file list and a preview. */
export interface IconsDone {
  bytes: Uint8Array;
  name: string;
  /** Names of the files inside the zip. */
  files: string[];
  /** The 512 pixel icon on its own, to show on the done card. */
  preview: Uint8Array;
}

/** Progress, the icon set or an error, as the worker sends them. */
export type IconsReply = WorkerReply<IconsStage, IconsDone>;
