import { beforeEach, describe, expect, it } from 'vitest';
import { forgetSettings, SAVED_SETTINGS, savedSettings } from './savedSettings';

describe('saved settings', () => {
  beforeEach(() => localStorage.clear());

  it('lists only the settings that are saved', () => {
    expect(savedSettings()).toEqual([]);
    localStorage.setItem('pdfpip:theme', 'light');
    localStorage.setItem('pdfpip:sound', 'on');
    expect(savedSettings().map((s) => s.label)).toEqual([
      'Light or dark theme',
      'Sound effects on',
    ]);
  });

  it('forgets every saved setting and leaves other keys alone', () => {
    for (const { key } of SAVED_SETTINGS) localStorage.setItem(key, 'x');
    localStorage.setItem('something-else', 'keep');
    expect(forgetSettings()).toBe(SAVED_SETTINGS.length);
    expect(savedSettings()).toEqual([]);
    expect(localStorage.getItem('something-else')).toBe('keep');
  });

  it('copes with no storage at all', () => {
    expect(savedSettings(null)).toEqual([]);
    expect(forgetSettings(null)).toBe(0);
  });
});
