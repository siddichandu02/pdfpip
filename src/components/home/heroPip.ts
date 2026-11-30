/**
 * What Pip is up to on the home page's drop card. Kept apart from drawing so
 * the 3D stage and the flat fallback act on the same moods, and so it can be
 * tested without a canvas.
 */

/** Little games Pip plays with paper while nobody needs it. */
export type IdleScene = 'tower' | 'airplane' | 'booklet' | 'juggle' | 'kick' | 'nap';

/** What a click or tap on Pip sets off. */
export type Reaction = 'confetti' | 'spin' | 'hop';

/**
 * Most urgent first: a file being dragged beats a file already caught, a
 * click shows over hovering, and Pip plays only when nothing else is going on.
 */
export type Mood = 'drag' | 'caught' | 'react' | 'hover' | 'idle';

export const IDLE_SCENES: readonly IdleScene[] = [
  'tower',
  'airplane',
  'booklet',
  'juggle',
  'kick',
  'nap',
];

/** Fewer, calmer games on a small screen. */
export const SMALL_SCENES: readonly IdleScene[] = ['tower', 'juggle', 'nap'];

export const REACTIONS: readonly Reaction[] = ['confetti', 'spin', 'hop'];

/** How long each game runs before the next, in ms. */
export const SCENE_MS: Record<IdleScene, number> = {
  tower: 7000,
  airplane: 5200,
  booklet: 6000,
  juggle: 6000,
  kick: 4800,
  nap: 8000,
};

/** How long a click reaction plays, in ms. */
export const REACT_MS = 1200;

export interface HeroPipState {
  hover: boolean;
  drag: boolean;
  caught: boolean;
  reaction: Reaction | null;
  scene: IdleScene;
  /** Bumped every time a game starts, so the same game can replay from the top. */
  take: number;
}

export type HeroPipEvent =
  | { type: 'hover'; on: boolean }
  | { type: 'drag'; on: boolean }
  | { type: 'drop' }
  | { type: 'reset' }
  /** `roll` in [0, 1) picks the reaction; tests pass it in, the page uses Math.random. */
  | { type: 'click'; roll: number }
  | { type: 'react-done' }
  | { type: 'next-scene'; roll: number; scenes?: readonly IdleScene[] };

export const initialHeroPip = (scene: IdleScene = 'tower'): HeroPipState => ({
  hover: false,
  drag: false,
  caught: false,
  reaction: null,
  scene,
  take: 0,
});

export function moodOf(s: HeroPipState): Mood {
  if (s.drag) return 'drag';
  if (s.caught) return 'caught';
  if (s.reaction) return 'react';
  if (s.hover) return 'hover';
  return 'idle';
}

/** A pick from `list` that is never `not`, so a game or reaction never repeats back to back. */
export function pickOther<T>(list: readonly T[], not: T | null, roll: number): T {
  const pool = list.filter((x) => x !== not);
  const from = pool.length ? pool : list;
  const i = Math.min(from.length - 1, Math.max(0, Math.floor(roll * from.length)));
  return from[i] as T;
}

export function heroPipReducer(s: HeroPipState, e: HeroPipEvent): HeroPipState {
  switch (e.type) {
    case 'hover':
      return s.hover === e.on ? s : { ...s, hover: e.on };
    case 'drag':
      return s.drag === e.on ? s : { ...s, drag: e.on };
    case 'drop':
      // The drag is over the moment the file lands.
      return { ...s, drag: false, caught: true, reaction: null };
    case 'reset':
      return s.caught ? { ...s, caught: false, take: s.take + 1 } : s;
    case 'click': {
      // While a file is in the air or in Pip's paws a click has nothing to add.
      if (s.drag) return s;
      return { ...s, reaction: pickOther(REACTIONS, s.reaction, e.roll) };
    }
    case 'react-done':
      // Back to playing, with the game started over so it does not pop in mid-throw.
      return s.reaction ? { ...s, reaction: null, take: s.take + 1 } : s;
    case 'next-scene': {
      // Only rotate while Pip is actually playing; otherwise keep the game for later.
      if (moodOf(s) !== 'idle') return s;
      const scenes = e.scenes ?? IDLE_SCENES;
      return { ...s, scene: pickOther(scenes, s.scene, e.roll), take: s.take + 1 };
    }
  }
}
