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
  NoToneMapping,
  type Scene,
  type WebGLRenderer,
} from 'three';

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
  scene.add(new HemisphereLight(LOOK.sky, LOOK.ground, LOOK.hemi));
  scene.add(new AmbientLight(0xffffff, LOOK.ambient));
  const sun = new DirectionalLight(0xffffff, LOOK.sun);
  const rim = new DirectionalLight(rimColor, LOOK.rim);
  scene.add(sun, rim);
  return { sun, rim };
}
