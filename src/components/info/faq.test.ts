import { describe, expect, it } from 'vitest';
import { hi } from '../../i18n/messages/hi';
import { lookup, type MessageTree } from '../../i18n/translate';
import { FAQ, faqIn, searchFaq } from './faq';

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

  it('searches Hindi words, and English ones on a Hindi page', () => {
    const tree = hi as unknown as MessageTree;
    const topics = faqIn((key) => {
      const leaf = lookup(tree, key);
      return typeof leaf === 'string' ? leaf : key;
    });
    const ids = (q: string) => searchFaq(topics, q).flatMap((t) => t.entries.map((e) => e.id));
    expect(topics[0]?.title).toBe('प्राइवेसी और सुरक्षा');
    expect(ids('पासवर्ड')).toContain('password');
    expect(ids('ऑफ़लाइन')).toContain('offline');
    expect(ids('gps')).toEqual(['location']);
  });

  it('gives every question its answer in every paragraph', () => {
    const sure = FAQ.flatMap((t) => t.entries).find((e) => e.id === 'sure');
    expect(sure?.a).toHaveLength(2);
    expect(sure?.a[1]).toMatch(/open on GitHub/);
  });
});
