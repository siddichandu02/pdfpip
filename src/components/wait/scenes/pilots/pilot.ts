/*
 * The contract between the 3D layer and each scene's pilot (`<x>3d.ts`): what
 * a pilot is given to build its cast (scene, colours, the user's pictures and
 * any scene-specific data), what it returns (a per-frame update), plus the
 * small helpers every pilot shares (scene to world points, easing, Pip's
 * blinks and tail sway).
 */
import { Vector3, type Color, type Scene } from 'three';
import type { NumberPosition } from '../../../../lib/pdf/number-format';
import type { Fox, Track } from '../../../pip3d/fox';

/** A watermark as the Watermark scene paints it: the user's words or picture, colour, angle and layout. */
export interface PaintMark {
  /** The words, or nothing for a picture mark. */
  text?: string;
  /** Picture to paint instead of words. */
  picture?: string;
  /** CSS colour of the words. */
  color?: string;
  /** Degrees counter-clockwise. */
  angle?: number;
  tiled?: boolean;
}

/** A QR code as the QR scene builds it: one '1' or '0' per module, row by row. */
export interface BlockCode {
  size: number;
  bits: string;
  /** CSS colours of the dark and light modules. */
  ink?: string;
  paper?: string;
  /** The user's logo, pressed into the middle at the end. */
  logo?: string;
}

/** What a pilot gets to build its 3D cast with. */
export interface PilotContext {
  scene: Scene;
  track: Track;
  /** Pip's own colour in this scene. */
  pip: Color;
  /** The tool's accent colour. */
  accent: Color;
  /**
   * First-page pictures of the user's files, as image URLs. Extract images
   * puts the PDF's page first (empty when there is none), then the pictures.
   */
  thumbs: readonly string[];
  /** How many pieces the scene shows, where it has a count (Split's slices, Rotate's pages, Organize's cards, the GIF's frames). */
  slices?: number;
  /** A short label the scene shows, where it has one (Convert's new format, "JPG"). */
  label?: string;
  /** The output's shape, width / height, where the scene shows it (Resize's pattern). */
  aspect?: number;
  /** What each page's stamp says, where the scene stamps pages (Page numbers); null leaves a page bare. */
  labels?: readonly (string | null)[];
  /** Where on the page the number goes (Page numbers). */
  position?: NumberPosition;
  /** The watermark the roller paints on (Watermark). */
  mark?: PaintMark;
  /** Everything was removed, so the new label gets a tick instead of words (Edit details). */
  wiped?: boolean;
  /** The answers are being locked in, so the field boxes melt away (Fill form). */
  flatten?: boolean;
  /** The code the blocks carry (QR); a sample one when missing. */
  code?: BlockCode;
  /** The palette being saved, as CSS colours (Color palette); house colours when missing. */
  colors?: readonly string[];
}

/** Moves the 3D cast for one frame. t: seconds the layer has run; dt: since the last frame. */
export interface Pilot {
  update: (progress: number, t: number, dt: number) => void;
}

/** Scene point (y down) to world point (y up). */
export const world = (x: number, y: number, z = 0, out = new Vector3()) => out.set(x, -y, z);

/** Frames per second independent easing toward a target. */
export const follow = (from: number, to: number, rate: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-rate * dt));

/**
 * The little things that make Pip look alive whatever the scene: a blink every
 * few seconds, a tail that sways, and feet that step when the body moves.
 */
export function aliveness(fox: Fox, t: number, walked: number, speed: number) {
  const blink = t % 3.4 < 0.12 ? 0.15 : 1;
  fox.eyes.scale.y = blink;
  fox.tail.rotation.z = -1.0 + Math.sin(t * 2.1) * 0.12;
  const k = Math.min(1, speed / 25);
  const phase = walked * 0.16;
  fox.legL.rotation.x = Math.sin(phase) * 0.55 * k;
  fox.legR.rotation.x = -Math.sin(phase) * 0.55 * k;
  fox.body.position.y = 9 + Math.abs(Math.sin(phase)) * 1.4 * k;
}
