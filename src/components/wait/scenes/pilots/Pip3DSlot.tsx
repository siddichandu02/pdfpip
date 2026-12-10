/*
 * Where a wait scene mounts its 3D layer: lazy-loads Pip3DLayer, and if the
 * chunk fails to load or the layer throws, reports it so the scene falls back
 * to its flat drawing. Renders nothing while 3D is off.
 */
import { lazy, Suspense } from 'react';
import { Fallback } from '../Fallback';
import type { Pip3DLayerProps } from './Pip3DLayer';
import { loadPip3D, type Pip3D } from './usePip3D';

const Pip3DLayer = lazy(loadPip3D);

/** Put this inside the scene's positioned box, after the flat drawing. */
export function Pip3DSlot({
  pip3d,
  ...props
}: Omit<Pip3DLayerProps, 'onReady' | 'onFail'> & { pip3d: Pip3D }) {
  if (!pip3d.on) return null;
  return (
    <Fallback onError={pip3d.fail}>
      <Suspense fallback={null}>
        <Pip3DLayer {...props} onReady={pip3d.ready} onFail={pip3d.fail} />
      </Suspense>
    </Fallback>
  );
}
