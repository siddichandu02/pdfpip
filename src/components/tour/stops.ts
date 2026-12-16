/** The tour's three stops, each pointing at an element marked with data-tour. */
export const STOPS = ['drop', 'tools', 'check'] as const;
export type Stop = (typeof STOPS)[number];
