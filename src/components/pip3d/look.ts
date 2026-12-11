/**
 * The shared light and colour set-up for every 3D canvas (home hero, wait
 * scene stages, paper helpers), so 3D Pip comes out in the same bright
 * colours as the flat 2D drawing next to it.
 *
 * No tone mapping: the lights are balanced so a page-facing fold of Pip's
 * paper lands within a few percent of its CSS colour, while folds turned away
 * still fall into a clear shade. The ground colour of the sky light is a pale
 * lilac rather than a dark purple, so the undersides stay colourful.
 */
import {
  AmbientLight,
  type Color,
  DirectionalLight,
  HemisphereLight,
  LinearMipmapLinearFilter,
  NoToneMapping,
  type Scene,
  SRGBColorSpace,
  type Texture,
  type WebGLRenderer,
} from 'three';

/** Sharper pages seen at an angle, without paying for the full 16x. */
const MAX_ANISOTROPY = 8;
/** What the graphics chip allows, read from the last renderer set up here. */
let anisotropy = 1;

/** Light strengths, tuned by measuring the rendered fox against the 2D fill. */
export const LOOK = {
  sky: 0xffffff,
  ground: 0xaaa1ca,
  hemi: 1.8,
  ambient: 0.3,
  sun: 2.2,
  rim: 2.2,
} as const;

export interface PaperLights {
  /** Warm-white key light from the front; callers place it for their camera. */
  sun: DirectionalLight;
  /** Cool light from behind that traces the folds' edges. */
  rim: DirectionalLight;
}

/**
 * Sets the renderer's tone mapping and adds the shared lights to `scene`.
 * Returns the two directional lights so the caller can place them.
 *
 * @example
 * const { sun, rim } = applyPaperLook(renderer, scene, cssColor('sky'));
 * sun.position.set(x, 90, dist);
 */
export function applyPaperLook(
  renderer: WebGLRenderer,
  scene: Scene,
  rimColor: Color,
): PaperLights {
  renderer.toneMapping = NoToneMapping;
  readAnisotropy(renderer);
  scene.add(new HemisphereLight(LOOK.sky, LOOK.ground, LOOK.hemi));
  scene.add(new AmbientLight(0xffffff, LOOK.ambient));
  const sun = new DirectionalLight(0xffffff, LOOK.sun);
  const rim = new DirectionalLight(rimColor, LOOK.rim);
  scene.add(sun, rim);
  return { sun, rim };
}

/** Notes how much anisotropic filtering this graphics chip allows, for `crisp`. */
export function readAnisotropy(renderer: WebGLRenderer) {
  anisotropy = Math.min(MAX_ANISOTROPY, renderer.capabilities.getMaxAnisotropy() || 1);
}

/**
 * Marks a picture texture (page thumbnail, label, photo) as sRGB, with
 * mipmaps and anisotropic filtering, so it stays crisp when small or tilted.
 * Use it on every texture that shows a picture, not on masks or glows.
 */
export function crisp<T extends Texture>(tex: T): T {
  tex.colorSpace = SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.anisotropy = anisotropy;
  return tex;
}
