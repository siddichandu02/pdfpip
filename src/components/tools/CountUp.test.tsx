import { act, render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { CountUp } from './CountUp';

type Callback = (entries: { isIntersecting: boolean }[]) => void;

describe('CountUp', () => {
  const original = globalThis.IntersectionObserver;
  let fire: Callback | null = null;

  beforeEach(() => {
    fire = null;
    class Watcher {
      constructor(cb: Callback) {
        fire = cb;
      }
      observe() {}
      disconnect() {}
    }
    Object.assign(globalThis, { IntersectionObserver: Watcher });
  });
  afterEach(() => {
    Object.assign(globalThis, { IntersectionObserver: original });
    vi.restoreAllMocks();
  });

  const below = () =>
    vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ top: 5000, bottom: 5020 } as DOMRect);

  it('shows the number straight away when it is already on screen', () => {
    render(<CountUp value={26} />);
    expect(screen.getByText('26')).toBeInTheDocument();
  });

  it('waits at zero below the fold, then counts up when seen', async () => {
    below();
    vi.useFakeTimers();
    render(<CountUp value={26} duration={0.2} />);
    expect(screen.getByText('0')).toBeInTheDocument();
    act(() => fire?.([{ isIntersecting: true }]));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(screen.getByText('26')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('never counts when motion should stay still', () => {
    below();
    render(
      <MotionConfig reducedMotion="always">
        <CountUp value={26} />
      </MotionConfig>,
    );
    expect(screen.getByText('26')).toBeInTheDocument();
  });
});
