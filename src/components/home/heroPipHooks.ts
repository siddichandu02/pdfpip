import { useEffect, useReducer, useRef, useState, type Dispatch } from 'react';
import { whenIdle } from '../../lib/whenIdle';
import { makePreview } from '../drop/preview';
import { canUse3D } from '../wait/scenes/three';
import {
  IDLE_SCENES,
  REACT_MS,
  SCENE_MS,
  SMALL_SCENES,
  heroPipReducer,
  initialHeroPip,
  moodOf,
  type HeroPipEvent,
  type HeroPipState,
} from './heroPip';

export type Pip3DMode = 'flat' | 'ready';

/** Its own chunk; three.js is shared with the wait-scene helpers. */
export const loadHeroPip3D = () => import('./pip3d/HeroPip3D');

/**
 * Pip's moods on the drop card, kept in step with the page: a file dragged
 * anywhere over it, a file caught. Rotates the idle games and ends click
 * reactions on their own clocks.
 */
export function useHeroPip({
  dragging,
  caught,
  small,
  still,
}: {
  dragging: boolean;
  caught: boolean;
  small: boolean;
  still: boolean;
}): [HeroPipState, Dispatch<HeroPipEvent>] {
  const [state, dispatch] = useReducer(heroPipReducer, undefined, () =>
    initialHeroPip((small ? SMALL_SCENES : IDLE_SCENES)[Math.floor(Math.random() * 3)]),
  );

  useEffect(() => dispatch({ type: 'drag', on: dragging }), [dragging]);
  useEffect(() => dispatch({ type: caught ? 'drop' : 'reset' }), [caught]);

  const mood = moodOf(state);
  useEffect(() => {
    if (mood !== 'idle' || still) return;
    const id = window.setTimeout(
      () =>
        dispatch({
          type: 'next-scene',
          roll: Math.random(),
          scenes: small ? SMALL_SCENES : IDLE_SCENES,
        }),
      SCENE_MS[state.scene],
    );
    return () => window.clearTimeout(id);
  }, [mood, state.scene, state.take, small, still]);

  useEffect(() => {
    if (!state.reaction) return;
    const id = window.setTimeout(() => dispatch({ type: 'react-done' }), REACT_MS);
    return () => window.clearTimeout(id);
  }, [state.reaction, state.take]);

  return [state, dispatch];
}

export /**
 * Starts the 3D Pip after first paint, once the browser is idle, so it never
 * slows the page down. Stays flat without WebGL or if the 3D layer fails.
 */
function useLate3D() {
  const [want, setWant] = useState(false);
  const [mode, setMode] = useState<Pip3DMode>('flat');
  useEffect(() => {
    if (!canUse3D()) return;
    let cancel = () => {};
    const raf = requestAnimationFrame(() => {
      cancel = whenIdle(() => setWant(true), 2500);
    });
    return () => {
      cancelAnimationFrame(raf);
      cancel();
    };
  }, []);
  return {
    on: want,
    mode,
    ready: () => setMode('ready'),
    fail: () => {
      setWant(false);
      setMode('flat');
    },
  };
}

/** The first page or photo of what was dropped, for Pip to catch. */
export function useCaughtPicture(file: File | undefined, enabled: boolean) {
  const [url, setUrl] = useState<string | null>(null);
  const made = useRef<string | null>(null);
  useEffect(() => {
    if (!file || !enabled) return;
    let live = true;
    makePreview(file, 160)
      .then((p) => {
        if (!live) {
          if (p.url) URL.revokeObjectURL(p.url);
          return;
        }
        made.current = p.url;
        setUrl(p.url);
      })
      .catch(() => {});
    return () => {
      live = false;
      if (made.current) URL.revokeObjectURL(made.current);
      made.current = null;
      setUrl(null);
    };
  }, [file, enabled]);
  return url;
}
