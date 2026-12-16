/**
 * "Show me around" can be clicked from any page. It leaves a request here,
 * then goes home; the tour on the home page picks it up when it mounts (or
 * right away if it is already showing).
 */

let pending = false;
const listeners = new Set<() => void>();

export function requestTour() {
  pending = true;
  listeners.forEach((l) => l());
}

/** True once per request. */
export function takeTourRequest(): boolean {
  const was = pending;
  pending = false;
  return was;
}

export function onTourRequest(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
