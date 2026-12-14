import type { I18n } from '../../i18n';
import type { FrameKind, ShotLook } from '../../lib/image/beautify';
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

/** Tall screenshots are almost always from a phone. */
export const frameFor = (width: number, height: number): FrameKind =>
  height / width > 1.6 ? 'phone' : 'browser';

type Words = Pick<I18n, 't'>;

/** The background's name in the page language (a picked colour is its hex code). */
export function groundName(look: Pick<ShotLook, 'ground'>, { t }: Words) {
  const g = look.ground;
  if (g.kind === 'mesh') return t(`shot.mesh.${g.id}`);
  if (g.kind === 'blur') return t('shot.blur');
  if (g.kind === 'clear') return t('shot.clear');
  return g.color;
}

/** One line for screen readers, saying what the preview shows. */
export function describeLook(look: ShotLook, words: Words) {
  const ground = groundName(look, words);
  return words.t(`shot.preview.${look.frame}`, {
    ground: look.ground.kind === 'solid' ? ground : ground.toLowerCase(),
  });
}
