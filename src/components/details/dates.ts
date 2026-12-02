const FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const WITH_TIME = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** "5 Mar 2024" in the reader's own style. */
export const shortDate = (iso: string) => FORMAT.format(new Date(iso));

/** "5 Mar 2024, 10:20" in the reader's own style. */
export const longDate = (iso: string) => WITH_TIME.format(new Date(iso));
