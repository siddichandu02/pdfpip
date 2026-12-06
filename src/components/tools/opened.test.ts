import { act, renderHook } from '@testing-library/react';
import { TOOLS } from '../../tools';
import { OPENED_KEY, getOpenedTools, markOpened, resetOpenedCache } from './opened';
import { useNewTools } from './useNewTools';

beforeEach(() => {
  localStorage.clear();
  resetOpenedCache();
});

describe('opened tools', () => {
  it('starts empty and remembers each tool once, in registry order', () => {
    expect(getOpenedTools().size).toBe(0);
    markOpened('sign');
    markOpened('merge');
    markOpened('sign');
    expect(JSON.parse(localStorage.getItem(OPENED_KEY) ?? '[]')).toEqual(['merge', 'sign']);
  });

  it('ignores unknown ids and junk in storage', () => {
    markOpened('teleport');
    expect(getOpenedTools().size).toBe(0);
    localStorage.setItem(OPENED_KEY, '{"oops":1}');
    resetOpenedCache();
    expect(getOpenedTools().size).toBe(0);
    localStorage.setItem(OPENED_KEY, '["merge", 4, "nope"]');
    resetOpenedCache();
    expect([...getOpenedTools()]).toEqual(['merge']);
  });

  it('survives a reload', () => {
    markOpened('favicon');
    resetOpenedCache();
    expect(getOpenedTools().has('favicon')).toBe(true);
  });
});

describe('useNewTools', () => {
  const day = new Date('2026-12-06T09:00:00Z');

  it('drops the badge from a new tool once it has been opened', () => {
    const { result } = renderHook(() => useNewTools(TOOLS, day));
    expect(result.current.has('images-to-gif')).toBe(true);
    act(() => markOpened('images-to-gif'));
    expect(result.current.has('images-to-gif')).toBe(false);
    // The next newest does not step in: the badge marks what is new, not a quota.
    expect(result.current.size).toBe(5);
  });
});
