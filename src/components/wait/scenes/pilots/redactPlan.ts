import { FLOOR_Y, MARK_END, markerState, type MarkerAct } from '../markerPath';

/*
 * What the 3D Pip does in the redact scene at progress p. Pure numbers in
 * scene units, so the flat ink bars and the 3D marker read the same story and
 * tests can check any moment.
 */

/** Pip is drawn this many scene units per model unit (about as tall as the flat Pip). */
export const REDACT_SCALE = 2;
/** Pip stands this far in front of the easel, in scene units. */
export const REDACT_Z = 14;
/** Pip's feet stay this far left of the felt tip while drawing, so the arm and marker reach. */
export const STAND_GAP = 72;
/** Where Pip stands before and after drawing. */
export const HOME_X = 112;
const MIN_X = 100;
const MAX_X = 196;
/** From the end of the marking, how long until the cap is on (in progress). */
const CAP_SPAN = 0.07;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export type RedactHold = 'draw' | 'raise' | 'proud';

export interface RedactPlan {
  act: MarkerAct;
  /** The felt tip, in scene units; on the paper while inking. */
  tip: { x: number; y: number };
  inking: boolean;
  /** Where Pip's feet are heading along the floor. */
  standX: number;
  floorY: number;
  /** How the marker is held: drawing, held upright, or raised in a proud pose. */
  hold: RedactHold;
  /** The cap's trip from the left paw onto the marker, 0 to 1. */
  cap: number;
  /** The left paw's reach toward the marker for the capping, 0 to 1 and back. */
  capReach: number;
}

export function redactPlan(progress: number): RedactPlan {
  const p = Number.isFinite(progress) ? clamp01(progress) : 0;
  const s = markerState(p);
  const cap = s.act === 'finale' ? 1 : s.act === 'frame' ? clamp01((p - MARK_END) / CAP_SPAN) : 0;
  // The paw goes over with the cap, then back down once it clicks on.
  const back = s.act === 'mark' ? 0 : clamp01((p - MARK_END - CAP_SPAN) / 0.04);
  const capReach = s.act === 'finale' ? 0 : cap * (1 - back);
  const standX = s.act === 'mark' ? Math.min(MAX_X, Math.max(MIN_X, s.tip.x - STAND_GAP)) : HOME_X;
  return {
    act: s.act,
    tip: s.tip,
    inking: s.inking,
    standX,
    floorY: FLOOR_Y,
    hold: s.act === 'mark' ? 'draw' : s.act === 'frame' ? 'raise' : 'proud',
    cap,
    capReach,
  };
}
