/* Tells a part of the app that could not be fetched from one that broke. */

/** True when an error means a chunk of the app could not be fetched, not that it broke. */
export function isLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === 'ChunkLoadError') return true;
  return /dynamically imported module|importing a module script failed|failed to fetch|error loading dynamically|chunk failed/i.test(
    error.message,
  );
}
