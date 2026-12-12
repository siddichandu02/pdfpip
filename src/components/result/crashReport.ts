/* Turns a crash into a few plain lines someone can paste into a bug report. */

/** Plain text describing a crash: where it happened, the version and the first stack lines. */
export function crashReport(where: string, error: unknown): string {
  const err = error instanceof Error ? error : new Error(String(error));
  const stack = (err.stack ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at ') || line.includes('@'))
    .slice(0, 5);
  return [
    `${where}, version ${__APP_VERSION__}`,
    `${err.name}: ${err.message || 'no message'}`,
    ...stack,
  ].join('\n');
}
