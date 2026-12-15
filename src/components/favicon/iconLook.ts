import type { IconGround, IconLook } from '../../lib/image/favicon';

export const FIRST_LOOK: IconLook = {
  fit: 'contain',
  padding: 0.06,
  ground: { kind: 'clear' },
  corners: 0.18,
};

export type GroundId = 'clear' | 'white' | 'ink' | 'violet' | 'coral' | 'sunshine' | 'sky';

export const GROUNDS: readonly { id: GroundId; ground: IconGround }[] = [
  { id: 'clear', ground: { kind: 'clear' } },
  { id: 'white', ground: { kind: 'solid', color: '#ffffff' } },
  { id: 'ink', ground: { kind: 'solid', color: '#0b0b1a' } },
  { id: 'violet', ground: { kind: 'solid', color: '#7c5cff' } },
  { id: 'coral', ground: { kind: 'solid', color: '#ff6b8b' } },
  { id: 'sunshine', ground: { kind: 'solid', color: '#ffc857' } },
  { id: 'sky', ground: { kind: 'solid', color: '#4cc9f0' } },
];

export function sameGround(a: IconGround, b: IconGround) {
  if (a.kind === 'solid' && b.kind === 'solid')
    return a.color.toLowerCase() === b.color.toLowerCase();
  return a.kind === b.kind;
}
