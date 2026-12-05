import { MESHES, type FrameKind, type ShotLook } from '../../lib/image/beautify';
import type { BeautifyType } from '../../workers/beautify-protocol';

export interface ShotSave {
  scale: 1 | 2;
  type: BeautifyType;
}

export const FIRST_LOOK: ShotLook = {
  ground: { kind: 'mesh', id: 'dusk' },
  padding: 0.1,
  radius: 0.02,
  shadow: 0.55,
  frame: 'browser',
  address: '',
  shape: 'auto',
};

export const FRAME_NAMES: Record<FrameKind, string> = {
  none: 'No frame',
  browser: 'Light browser window',
  'browser-dark': 'Dark browser window',
  phone: 'Phone',
};

/** Tall screenshots are almost always from a phone. */
export const frameFor = (width: number, height: number): FrameKind =>
  height / width > 1.6 ? 'phone' : 'browser';

export function groundName(look: Pick<ShotLook, 'ground'>) {
  const g = look.ground;
  if (g.kind === 'mesh') return MESHES[g.id].label;
  if (g.kind === 'blur') return 'Blurred screenshot';
  if (g.kind === 'clear') return 'See-through';
  return g.color;
}

/** One line for screen readers, saying what the preview shows. */
export function describeLook(look: ShotLook) {
  const frame =
    look.frame === 'none'
      ? 'the screenshot'
      : `the screenshot in a ${FRAME_NAMES[look.frame].toLowerCase()}`;
  return `${frame} on a ${groundName(look).toLowerCase()} background`;
}
