import { makeTranslator, type I18n } from '../../i18n/context';
import { en } from '../../i18n/messages/en';

const english = makeTranslator('en', en);

export type ListKind = 'pdf' | 'image' | 'file';

/**
 * What a screen reader hears when files join the list, e.g. "a.pdf added. 3 PDFs
 * in the list." Several at once are counted rather than read out one by one.
 */
export function addedMessage(
  names: readonly string[],
  total: number,
  kind: ListKind = 'file',
  { t, tn }: Pick<I18n, 't' | 'tn'> = english,
) {
  if (names.length === 0) return '';
  const what =
    names.length === 1 && names[0] !== undefined
      ? t('list.addedOne', { name: names[0] })
      : tn(`list.added.${kind}`, names.length);
  return `${what} ${tn(`list.inList.${kind}`, total)}`;
}
