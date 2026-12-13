import type { I18n } from '../../i18n';
import { GROUP_ORDER, type DetailGroup, type PhotoDetails } from '../../lib/image/exif-details';

type Words = Pick<I18n, 't'>;

/** "a, b and c", with the page's word for "and". */
function list(words: string[], { t }: Words): string {
  if (words.length <= 1) return words.join('');
  return t('exif.and', {
    rest: words.slice(0, -1).join(', '),
    last: words[words.length - 1] ?? '',
  });
}

/** "Anyone who gets this photo can see where it was taken, when and which camera took it." */
export function singleLine(d: PhotoDetails | undefined, words: Words): string {
  const { t } = words;
  const groups = d ? GROUP_ORDER.filter((g) => d.groups[g] && g !== 'settings') : [];
  if (!groups.length) {
    return d?.groups.settings || d?.total ? t('exif.onlyTechnical') : t('exif.nothingPersonal');
  }
  const phrases = groups.slice(0, 3).map((g: DetailGroup) => t(`exifPhrase.${g}`));
  return t('exif.anyone', { list: list(phrases, words) });
}

export function batchLine(count: number, withPlace: number, withAny: number, { t }: Words): string {
  if (withPlace === count) return t('exif.allPlace', { count });
  if (withPlace > 0) return t('exif.somePlace', { some: withPlace, count });
  if (withAny > 0) return t('exif.someAny', { some: withAny, count });
  return t('exif.noneBatch', { count });
}

/** One short line for a photo in the strip: "Location, date and camera". */
export function revealWords(d: PhotoDetails, words: Words): string {
  const { t } = words;
  const found = GROUP_ORDER.filter((g) => d.groups[g]).map((g) => t(`exifWord.${g}`));
  if (!found.length) return d.total ? t('exif.revealTechnical') : t('exif.revealNothing');
  const first = found[0] as string;
  found[0] = first.charAt(0).toLocaleUpperCase() + first.slice(1);
  return list(found, words);
}
