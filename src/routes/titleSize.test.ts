import { titleSize } from './titleSize';

describe('titleSize', () => {
  it('keeps the usual size for names with ordinary words', () => {
    expect(titleSize('Merge PDF')).toBe('text-5xl');
    expect(titleSize('Screenshot beautifier')).toBe('text-5xl');
  });

  it('shrinks with the screen when one word is very long', () => {
    expect(titleSize('Redimensionar y recortar')).toMatch(/clamp/);
  });
});
