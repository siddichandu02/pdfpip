// What a PDF says about itself (title, author, the app that made it, dates)
// and the edits the user makes to it. No pdf-lib here, so the page can use it.

/** One extra entry some apps leave in the file, like "Company" or "SourceModified". */
export interface CustomDetail {
  key: string;
  value: string;
}

/** Everything the Edit metadata tool reads out of a PDF to show the user. */
export interface PdfDetails {
  title: string;
  author: string;
  subject: string;
  keywords: string[];
  /** The app the document was written in, e.g. "Microsoft Word". */
  creator: string;
  /** The app that turned it into a PDF, e.g. "macOS Quartz PDFContext". */
  producer: string;
  /** ISO dates, or null when the file has none (or one nobody can read). */
  created: string | null;
  modified: string | null;
  custom: CustomDetail[];
  /** The file also carries an XMP packet, a second copy of the details. */
  hasXmp: boolean;
  pages: number;
}

/** What the user wants the saved file to say, and which old details to keep. */
export interface DetailEdits {
  title: string;
  author: string;
  subject: string;
  keywords: string[];
  /** Keep the names of the apps that made the file. */
  keepApps: boolean;
  /** Keep the created and modified dates. */
  keepDates: boolean;
  /** Keep extra entries left by other apps. */
  keepCustom: boolean;
}

export const LIMITS = { title: 300, author: 200, subject: 500, keyword: 60, keywords: 30 };

export const EMPTY_DETAILS: PdfDetails = {
  title: '',
  author: '',
  subject: '',
  keywords: [],
  creator: '',
  producer: '',
  created: null,
  modified: null,
  custom: [],
  hasXmp: false,
  pages: 0,
};

/** Everything off: what "Remove all" sets. */
export const WIPED_EDITS: DetailEdits = {
  title: '',
  author: '',
  subject: '',
  keywords: [],
  keepApps: false,
  keepDates: false,
  keepCustom: false,
};

/** Start editing from what the file already says, keeping everything. */
export function editsFrom(details: PdfDetails): DetailEdits {
  return {
    title: details.title,
    author: details.author,
    subject: details.subject,
    keywords: details.keywords,
    keepApps: true,
    keepDates: true,
    keepCustom: true,
  };
}

/**
 * "travel, Rome; 2024" -> ["travel", "Rome", "2024"]. Splits on commas,
 * semicolons and new lines, drops repeats (ignoring case) and caps the list.
 */
export function splitKeywords(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,;\n\r]+/)) {
    const word = part.trim().replace(/\s+/g, ' ').slice(0, LIMITS.keyword);
    const id = word.toLowerCase();
    if (!word || seen.has(id)) continue;
    seen.add(id);
    out.push(word);
    if (out.length >= LIMITS.keywords) break;
  }
  return out;
}

const tidy = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max);

/** Trim, cap lengths and tidy keywords before writing. */
export function cleanEdits(edits: DetailEdits): DetailEdits {
  return {
    title: tidy(edits.title, LIMITS.title),
    author: tidy(edits.author, LIMITS.author),
    subject: tidy(edits.subject, LIMITS.subject),
    keywords: splitKeywords(edits.keywords.join(',')),
    keepApps: edits.keepApps,
    keepDates: edits.keepDates,
    keepCustom: edits.keepCustom,
  };
}

/** True when the edits leave nothing at all behind. */
export function isWipe(edits: DetailEdits): boolean {
  const e = cleanEdits(edits);
  return (
    !e.title &&
    !e.author &&
    !e.subject &&
    e.keywords.length === 0 &&
    !e.keepApps &&
    !e.keepDates &&
    !e.keepCustom
  );
}

/** How many separate details the file carries, for "7 details found". */
export function countDetails(d: PdfDetails): number {
  return (
    [d.title, d.author, d.subject, d.creator, d.producer].filter(Boolean).length +
    (d.keywords.length > 0 ? 1 : 0) +
    (d.created ? 1 : 0) +
    (d.modified ? 1 : 0) +
    d.custom.length
  );
}

/** How many details the saved file will carry with these edits. */
export function countKept(d: PdfDetails, edits: DetailEdits): number {
  const e = cleanEdits(edits);
  return (
    [e.title, e.author, e.subject].filter(Boolean).length +
    (e.keywords.length > 0 ? 1 : 0) +
    (e.keepApps ? [d.creator, d.producer].filter(Boolean).length : 0) +
    (e.keepDates ? (d.created ? 1 : 0) + (d.modified ? 1 : 0) : 0) +
    (e.keepCustom ? d.custom.length : 0)
  );
}

/** True when saving would change nothing the user can see. */
export function sameAsFile(d: PdfDetails, edits: DetailEdits): boolean {
  const e = cleanEdits(edits);
  const keep = cleanEdits(editsFrom(d));
  return (
    e.title === keep.title &&
    e.author === keep.author &&
    e.subject === keep.subject &&
    e.keywords.join('\n') === keep.keywords.join('\n') &&
    (e.keepApps || (!d.creator && !d.producer)) &&
    (e.keepDates || (!d.created && !d.modified)) &&
    (e.keepCustom || d.custom.length === 0) &&
    !d.hasXmp
  );
}

/** "report.pdf" -> "report-clean.pdf" after a wipe, else "report-edited.pdf". */
export function detailsName(name: string, wiped: boolean): string {
  const base = name.replace(/\.pdf$/i, '').trim() || 'document';
  return `${base}-${wiped ? 'clean' : 'edited'}.pdf`;
}
