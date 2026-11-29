import { describe, expect, it } from 'vitest';
import { FAQ, searchFaq } from './faq';

describe('faq search', () => {
  it('returns every topic for an empty query', () => {
    expect(searchFaq(FAQ, '  ')).toHaveLength(FAQ.length);
  });

  it('matches extra search words and every typed word', () => {
    const ids = (q: string) => searchFaq(FAQ, q).flatMap((t) => t.entries.map((e) => e.id));
    expect(ids('iphone')).toContain('heic');
    expect(ids('GPS')).toEqual(['location']);
    expect(ids('offline install')).toEqual(['offline']);
    expect(ids('zzzz')).toEqual([]);
  });

  it('drops topics with no matching question', () => {
    expect(searchFaq(FAQ, 'password').map((t) => t.id)).toEqual(['files']);
  });

  it('uses unique ids', () => {
    const all = FAQ.flatMap((t) => t.entries.map((e) => e.id));
    expect(new Set(all).size).toBe(all.length);
  });
});
