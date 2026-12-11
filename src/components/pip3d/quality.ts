/**
 * How many device pixels the 3D canvases draw per CSS pixel.
 *
 * Text and SVG around the 3D layers draw at the screen's full density, so the
 * canvases start there too (up to 2x). If a slow graphics chip cannot keep up,
 * the density steps down a notch at a time and climbs back once frames are
 * quick again. Software WebGL always draws at 1x. Used by the home hero, every
 * wait scene stage and the paper helpers.
 */

/** The densities a canvas may draw at, sharpest first. */
export const DPR_STEPS = [2, 1.5, 1.25, 1] as const;
/** Average frame time (ms) over a window that counts as too slow. */
export const SLOW_MS = 20;
/** Average frame time (ms) that counts as smooth enough to step back up (keeping up with a 60 Hz screen). */
export const QUICK_MS = 17.5;
/** Length of one measuring window, in ms of frames. */
const WINDOW_MS = 1000;
/** How many quick windows in a row before stepping back up (avoids flip-flopping). */
const QUICK_WINDOWS = 3;
/** Gaps longer than this are pauses (tab hidden, scrolled away), not slow frames. */
const PAUSE_MS = 250;

/** The sharpest step that does not go past what the screen itself has. */
export function startStep(deviceDpr: number) {
  const i = DPR_STEPS.findIndex((s) => s <= Math.max(1, deviceDpr) + 1e-6);
  return i < 0 ? DPR_STEPS.length - 1 : i;
}

/** The pixel ratio a canvas starts at: full density up to 2, or 1 for software WebGL. */
export function startDpr(deviceDpr: number, software: boolean) {
  if (software) return 1;
  return Math.min(Math.max(1, deviceDpr), DPR_STEPS[0]);
}

export interface AdaptiveDpr {
  /** The pixel ratio to draw at now. */
  readonly dpr: number;
  /** Call once per drawn frame with the time since the last one (ms). */
  frame: (ms: number) => void;
}

/**
 * Watches frame times and calls `apply` with a new pixel ratio when it should
 * change. `apply` is called once at the start with the first ratio.
 *
 * @example
 * const quality = adaptiveDpr(window.devicePixelRatio, software, (dpr) => {
 *   renderer.setPixelRatio(dpr);
 *   renderer.setSize(host.clientWidth, host.clientHeight, false);
 * });
 * // in the frame loop:
 * quality.frame(now - lastFrame);
 */
export function adaptiveDpr(
  deviceDpr: number,
  software: boolean,
  apply: (dpr: number) => void,
): AdaptiveDpr {
  const device = Math.max(1, deviceDpr || 1);
  const top = startStep(device);
  let step = top;
  let dpr = software ? 1 : startDpr(device, false);
  let sum = 0;
  let count = 0;
  let quick = 0;
  apply(dpr);

  const set = (next: number) => {
    step = next;
    // The first step may sit between two steps (a 1.75x screen draws at 1.75).
    dpr = step === top ? startDpr(device, false) : (DPR_STEPS[step] ?? 1);
    apply(dpr);
  };

  return {
    get dpr() {
      return dpr;
    },
    frame(ms) {
      if (software || !(ms > 0) || ms > PAUSE_MS) return;
      sum += ms;
      count += 1;
      if (sum < WINDOW_MS) return;
      const avg = sum / count;
      sum = 0;
      count = 0;
      if (avg > SLOW_MS && step < DPR_STEPS.length - 1) {
        quick = 0;
        set(step + 1);
      } else if (avg < QUICK_MS && step > top) {
        quick += 1;
        if (quick >= QUICK_WINDOWS) {
          quick = 0;
          set(step - 1);
        }
      } else {
        quick = 0;
      }
    },
  };
}
