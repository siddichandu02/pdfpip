import type { BadgeId } from '../../lib/badges';
import type { Accent } from '../ui/accent';

/** Each badge's colour, matching the tools it is about where there is one. */
export const BADGE_ACCENT: Record<BadgeId, Accent> = {
  first: 'sunshine',
  merge: 'violet',
  ten: 'mint',
  explorer: 'sky',
  offline: 'coral',
  night: 'violet',
};
