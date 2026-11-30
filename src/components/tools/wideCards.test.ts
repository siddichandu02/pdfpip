import { describe, expect, it } from 'vitest';
import { wideCards } from './wideCards';

describe('wideCards', () => {
  it('widens the ends only when that fills whole rows of three', () => {
    expect(wideCards(10)).toEqual([0, 9]);
    expect(wideCards(11)).toEqual([0]);
    expect(wideCards(12)).toEqual([]);
    expect(wideCards(2)).toEqual([]);
  });
});
