import type { IconGround, IconLook } from '../../lib/image/favicon';

export const FIRST_LOOK: IconLook = {
  fit: 'contain',
  padding: 0.06,
  ground: { kind: 'clear' },
  corners: 0.18,
};

export const GROUNDS: readonly { name: string; ground: IconGround }[] = [
  { name: 'See-through', ground: { kind: 'clear' } },
  { name: 'White', ground: { kind: 'solid', color: '#ffffff' } },
  { name: 'Ink', ground: { kind: 'solid', color: '#0b0b1a' } },
  { name: 'Violet', ground: { kind: 'solid', color: '#7c5cff' } },
  { name: 'Coral', ground: { kind: 'solid', color: '#ff6b8b' } },
  { name: 'Sunshine', ground: { kind: 'solid', color: '#ffc857' } },
  { name: 'Sky', ground: { kind: 'solid', color: '#4cc9f0' } },
];

export function sameGround(a: IconGround, b: IconGround) {
  if (a.kind === 'solid' && b.kind === 'solid')
    return a.color.toLowerCase() === b.color.toLowerCase();
  return a.kind === b.kind;
}

export function groundLabel(g: IconGround) {
  return GROUNDS.find((o) => sameGround(o.ground, g))?.name ?? (g.kind === 'solid' ? g.color : '');
}

/** "rounded corners" etc., for the preview's spoken label. */
export function cornerWord(corners: number) {
  if (corners <= 0.01) return 'square';
  if (corners >= 0.49) return 'round';
  return 'rounded';
}
