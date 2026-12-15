import type { I18n } from '../../i18n';
import type { Messages } from '../../i18n/messages/en';
import type {
  CollageGround,
  CollageStyle,
  CollageType,
  ShapeId,
  SizeId,
} from '../../lib/image/collage';
import type { Layout } from '../../lib/image/collage-layout';

export interface CollageLook {
  shape: ShapeId;
  layout: string;
  gap: number;
  radius: number;
  style: CollageStyle;
  ground: CollageGround;
  size: SizeId;
  type: CollageType;
}

/** Prints lean, so they always keep a little room around them. */
export const PRINT_GAP = 26;

export const gapOf = (look: Pick<CollageLook, 'style' | 'gap'>) =>
  look.style === 'prints' ? Math.max(PRINT_GAP, look.gap) : look.gap;

type Named = Exclude<keyof Messages['collage']['layouts'], 'rows' | 'cols'>;

/** What a layout is called in the page language. */
export function layoutName(layout: Layout, { t, tn }: Pick<I18n, 't' | 'tn'>): string {
  if (layout.id.startsWith('rows-')) return tn('collage.layouts.rows', layout.count ?? 0);
  if (layout.id.startsWith('cols-')) return tn('collage.layouts.cols', layout.count ?? 0);
  return t(`collage.layouts.${layout.id as Named}`);
}
