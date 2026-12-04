import { useState } from 'react';
import { useStillMotion } from '../../../../useStillMotion';
import { canUse3D } from '../three';

export const loadPip3D = () => import('./Pip3DLayer');

/** Fetch the 3D Pip's chunk early (when files are added), so it is ready when the story plays. */
export function prefetchPip3D() {
  if (canUse3D()) void loadPip3D().catch(() => {});
}

export interface Pip3D {
  /** The 3D layer is wanted (WebGL, motion allowed, not failed). */
  on: boolean;
  /** The 3D Pip is drawing: hide the flat Pip and its held tool. */
  ghost: boolean;
  fail: () => void;
  ready: () => void;
}

/**
 * Whether a scene plays its 3D Pip. Off without WebGL, with reduced motion
 * or once the 3D layer fails; the flat Pip shows until the 3D one draws.
 */
export function usePip3D(): Pip3D {
  const still = useStillMotion();
  const [state, setState] = useState<'off' | 'loading' | 'ready'>(() =>
    canUse3D() ? 'loading' : 'off',
  );
  const on = state !== 'off' && !still;
  return {
    on,
    ghost: on && state === 'ready',
    fail: () => setState('off'),
    ready: () => setState((s) => (s === 'off' ? s : 'ready')),
  };
}
