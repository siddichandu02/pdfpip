import { describe, expect, it } from 'vitest';
import { CARD_WIDTH, cardLayout } from './palette-card';

describe('cardLayout', () => {
  it('puts the photo on top and the chips in one row', () => {
    const l = cardLayout(5, 1.5);
    expect(l.width).toBe(CARD_WIDTH);
    expect(l.photo).toMatchObject({ x: 48, y: 48, w: 1504 });
    expect(l.chips).toHaveLength(5);
    expect(new Set(l.chips.map((c) => c.y)).size).toBe(1);
    const last = l.chips[4];
    expect((last?.x ?? 0) + (last?.w ?? 0)).toBeLessThanOrEqual(CARD_WIDTH - 48 + 1);
    expect(l.chips[0]?.y).toBeGreaterThan((l.photo?.y ?? 0) + (l.photo?.h ?? 0));
  });

  it('wraps more than six chips to a second row', () => {
    const l = cardLayout(9, 1);
    expect(new Set(l.chips.map((c) => c.y)).size).toBe(2);
    expect(l.chips.filter((c) => c.y === l.chips[0]?.y)).toHaveLength(5);
    expect(l.height).toBeGreaterThan(cardLayout(5, 1).height);
  });

  it('keeps tall photos from swallowing the card, and works without one', () => {
    expect(cardLayout(4, 0.5).photo?.h).toBe(Math.round(1504 / 1.25));
    const bare = cardLayout(4, null);
    expect(bare.photo).toBeNull();
    expect(bare.chips[0]?.y).toBe(48);
  });
});
