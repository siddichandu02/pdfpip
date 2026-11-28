import { act, renderHook } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { useIdle } from './useIdle';

afterEach(() => vi.useRealTimers());

describe('useIdle', () => {
  it('turns true after a quiet spell and false on the next movement', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useIdle(1000));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(999));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);

    act(() => {
      window.dispatchEvent(new Event('keydown'));
    });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(true);
  });

  it('restarts the countdown on every movement', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useIdle(1000));
    act(() => vi.advanceTimersByTime(800));
    act(() => {
      window.dispatchEvent(new Event('pointermove'));
    });
    act(() => vi.advanceTimersByTime(800));
    expect(result.current).toBe(false);
  });

  it('stays awake when turned off', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ on }) => useIdle(1000, on), {
      initialProps: { on: true },
    });
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(true);
    rerender({ on: false });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(5000));
    expect(result.current).toBe(false);
  });
});
