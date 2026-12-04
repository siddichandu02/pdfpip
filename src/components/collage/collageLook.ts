import type {
  CollageGround,
  CollageStyle,
  CollageType,
  ShapeId,
  SizeId,
} from '../../lib/image/collage';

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
