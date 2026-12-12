import { describe, expect, it } from 'vitest';
import { makeTranslator } from '../../i18n/context';
import { es } from '../../i18n/messages/es';
import { HUGE_PHOTO, memoryBudget, sizeHint } from './sizeCheck';

const MB = 1024 * 1024;
const f = (name: string, mb: number) => ({ name, size: mb * MB });

describe('memoryBudget', () => {
  it('shrinks on devices with little memory', () => {
    expect(memoryBudget('pdf')).toBe(400 * MB);
    expect(memoryBudget('pdf', 8)).toBe(400 * MB);
    expect(memoryBudget('pdf', 4)).toBeLessThan(memoryBudget('pdf', 8));
    expect(memoryBudget('pdf', 2)).toBeLessThan(memoryBudget('pdf', 4));
    expect(memoryBudget('image')).toBeLessThan(memoryBudget('pdf'));
  });
});

describe('sizeHint', () => {
  it('stays quiet for everyday files', () => {
    expect(sizeHint([], 'pdf')).toBeNull();
    expect(sizeHint([f('a.pdf', 5), f('b.pdf', 20)], 'pdf')).toBeNull();
    expect(sizeHint([f('a.jpg', 4)], 'image')).toBeNull();
  });

  it('suggests batches for a big pile', () => {
    expect(sizeHint([f('a.pdf', 150), f('b.pdf', 150), f('c.pdf', 150)], 'pdf')).toMatch(
      /^That is 450\sMB in all\. If your browser runs out of memory, work through them/,
    );
  });

  it('names one huge file', () => {
    expect(sizeHint([f('scan.pdf', 180)], 'pdf', 2)).toMatch(
      /^scan\.pdf is 180\u00a0MB\..*This device has about 2 GB of memory\.$/,
    );
  });

  it('flags a very large photo', () => {
    expect(sizeHint([{ name: 'pano.jpg', size: HUGE_PHOTO + 1 }], 'image')).toMatch(
      /^pano\.jpg is a very large photo/,
    );
  });

  it('keeps a size on one line', () => {
    expect(sizeHint([f('a.pdf', 300), f('b.pdf', 300)], 'pdf')).toContain('600\u00a0MB');
  });

  it('only mentions memory on smaller devices', () => {
    const pile = [f('a.pdf', 200), f('b.pdf', 250)];
    expect(sizeHint(pile, 'pdf', 8)).not.toMatch(/GB of memory/);
    expect(sizeHint(pile, 'pdf', 4)).toMatch(/about 4 GB of memory/);
  });
});

describe('sizeHint in another language', () => {
  it('uses the translator it is given', () => {
    const { t } = makeTranslator('es', es);
    const hint = sizeHint([{ name: 'scan.pdf', size: 180 * 1024 * 1024 }], 'pdf', 2, t);
    expect(hint).toMatch(/^scan\.pdf ocupa 180\u00a0MB\./);
    expect(hint).toMatch(/unos 2 GB de memoria\.$/);
  });
});
