import type { I18n } from '../../i18n';
import { formatPages, type RangeProblem } from '../../lib/pdf/ranges';

type Words = Pick<I18n, 't' | 'tn'>;

/** A typed range that could not be read, said in the page's language. */
export function rangeMessage(problem: RangeProblem, { t, tn }: Words): string {
  switch (problem.code) {
    case 'empty':
    case 'zero':
      return t(`ranges.${problem.code}`);
    case 'notPage':
    case 'noNumber':
      return t(`ranges.${problem.code}`, { part: problem.part });
    case 'pastEnd':
      return t('ranges.pastEnd', {
        page: problem.page,
        pages: tn('ranges.pages', problem.count),
      });
    case 'backwards':
      return t('ranges.backwards', { part: problem.part, from: problem.from, to: problem.to });
  }
}

/** "page 3" or "pages 1-3, 5", for a list of page numbers. */
export function pagesLabel(pages: readonly number[], { tn }: Pick<I18n, 'tn'>): string {
  return tn('ranges.label', pages.length, { list: formatPages(pages) });
}
