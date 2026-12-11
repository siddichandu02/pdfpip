import { act, render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it, vi } from 'vitest';
import { FLIP_PAGES, flipsAt } from './pilots/flipPlan';
import { FlipbookScene } from './FlipbookScene';

const scene = () => screen.getByTestId('flipbook-scene');
const part = (name: string) => scene().querySelector(`[data-part="${name}"]`);

describe('FlipbookScene', () => {
  it('flips a page per share of progress, then flicks through the book', () => {
    const { rerender } = render(<FlipbookScene progress={0} pages={8} />);
    expect(scene()).toHaveAttribute('data-act', 'intro');
    expect(part('cover')).toHaveTextContent('8 frames');
    rerender(<FlipbookScene progress={0.3} />);
    expect(scene()).toHaveAttribute('data-act', 'action');
    expect(scene()).toHaveAttribute('data-flips', '2');
    expect(part('page')).not.toBeNull();
    rerender(<FlipbookScene progress={0.99} />);
    expect(scene()).toHaveAttribute('data-flips', String(FLIP_PAGES - 1));
    rerender(<FlipbookScene progress={1} />);
    expect(scene()).toHaveAttribute('data-act', 'finale');
    expect(part('flick')).not.toBeNull();
    expect(part('cover')).toBeNull();
  });

  it('never flips backwards as progress grows', () => {
    let last = 0;
    for (let p = 0; p <= 1.0001; p += 0.01) {
      const f = flipsAt(p);
      expect(f).toBeGreaterThanOrEqual(last);
      last = f;
    }
    expect(flipsAt(1)).toBe(FLIP_PAGES);
    expect(flipsAt(Number.NaN)).toBe(0);
  });

  it('shows the real photos on the pages', () => {
    render(<FlipbookScene progress={0.5} photos={['blob:a', 'blob:b']} />);
    const hrefs = [...scene().querySelectorAll('image')].map((i) => i.getAttribute('href'));
    expect(hrefs).toContain('blob:a');
  });

  it('bounces a ball across the pages when there are no photos', () => {
    render(<FlipbookScene progress={0.5} />);
    expect(part('ball-page')).not.toBeNull();
  });

  it('flicks the pages in the finale', () => {
    vi.useFakeTimers();
    render(<FlipbookScene progress={1} photos={['blob:a', 'blob:b', 'blob:c']} />);
    expect(part('flick')).toHaveAttribute('data-page', '0');
    act(() => vi.advanceTimersByTime(250));
    expect(part('flick')).toHaveAttribute('data-page', '2');
    vi.useRealTimers();
  });

  it('holds still with reduced motion', () => {
    vi.useFakeTimers();
    render(
      <MotionConfig reducedMotion="always">
        <FlipbookScene progress={1} photos={['blob:a', 'blob:b']} />
      </MotionConfig>,
    );
    act(() => vi.advanceTimersByTime(500));
    expect(part('flick')).toHaveAttribute('data-page', '0');
    expect(part('whoosh')).toBeNull();
    vi.useRealTimers();
  });
});
