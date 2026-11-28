/** Pets this close together count as one burst. */
export const PET_BURST_MS = 2500;
/** Pets in one burst that make Pip flip. */
export const PETS_FOR_FLIP = 5;

/**
 * Adds a pet at `now` and drops the ones that are too old to count.
 * Returns the recent pets and whether this one completes a flip; after a
 * flip the count starts again.
 */
export function addPet(recent: readonly number[], now: number) {
  const kept = [...recent.filter((t) => now - t < PET_BURST_MS), now];
  const flip = kept.length >= PETS_FOR_FLIP;
  return { recent: flip ? [] : kept, flip };
}
