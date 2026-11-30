import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { StampScene } from './StampScene';

const count = (c: HTMLElement, part: string) => c.querySelectorAll(`[data-part="${part}"]`).length;
const marks = (c: HTMLElement) =>
  [...c.querySelectorAll('[data-part="stamp-mark"]')].map((m) => m.textContent);

describe('StampScene', () => {
  it('stamps a page and moves it to the pile as progress grows', () => {
    const { container, rerender } = render(<StampScene progress={0} />);
    const scene = screen.getByTestId('stamp-scene');
    expect(scene).toHaveAttribute('data-stamped', '0');
    expect(count(container, 'page-waiting')).toBe(5);
    expect(count(container, 'page-done')).toBe(0);

    rerender(<StampScene progress={0.6} />);
    expect(scene).toHaveAttribute('data-stamped', '3');
    expect(count(container, 'page-waiting')).toBe(2);
    expect(marks(container)).toEqual(['1', '2', '3']);

    rerender(<StampScene progress={1} />);
    expect(count(container, 'page-waiting')).toBe(0);
    expect(scene).toHaveAttribute('data-act', 'finale');
  });

  it('writes the labels the user picked, leaving a skipped cover blank', () => {
    const { container } = render(
      <StampScene progress={1} pages={3} labels={[null, 'Page 1', 'Page 2']} />,
    );
    expect(count(container, 'page-done')).toBe(3);
    expect(marks(container)).toEqual(['Page 1', 'Page 2']);
  });

  it('puts the mark in the chosen corner', () => {
    const { container, rerender } = render(<StampScene progress={1} pages={1} />);
    const mark = () => container.querySelector('[data-part="stamp-mark"]');
    expect(mark()).toHaveAttribute('text-anchor', 'middle');
    rerender(<StampScene progress={1} pages={1} position="top-right" />);
    expect(mark()).toHaveAttribute('text-anchor', 'end');
    expect(Number(mark()?.getAttribute('y'))).toBeLessThan(0);
  });

  it('ignores progress outside 0 to 1', () => {
    const { rerender } = render(<StampScene progress={-1} />);
    expect(screen.getByTestId('stamp-scene')).toHaveAttribute('data-stamped', '0');
    rerender(<StampScene progress={Number.NaN} />);
    expect(screen.getByTestId('stamp-scene')).toHaveAttribute('data-stamped', '0');
    rerender(<StampScene progress={4} pages={2} />);
    expect(screen.getByTestId('stamp-scene')).toHaveAttribute('data-stamped', '2');
  });

  it('has Pip stamping until done, then cheering', () => {
    const { container, rerender } = render(<StampScene progress={0.2} />);
    expect(container.querySelector('[data-pose="hold"]')).not.toBeNull();
    expect(container.querySelector('[data-part="stamper"]')).toHaveAttribute(
      'data-stamping',
      'true',
    );
    rerender(<StampScene progress={1} />);
    expect(container.querySelector('[data-pose="celebrate"]')).not.toBeNull();
    expect(count(container, 'thump')).toBe(0);
  });

  it('shows the user page on the sheets', () => {
    const { container } = render(<StampScene progress={0.4} thumb="blob:first" />);
    const hrefs = [...container.querySelectorAll('image')].map((i) => i.getAttribute('href'));
    expect(hrefs).toContain('blob:first');
  });

  it('keeps still with reduced motion', () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <StampScene progress={0.4} />
      </MotionConfig>,
    );
    expect(container.querySelector('[data-part="stamper"]')).toHaveAttribute(
      'data-stamping',
      'false',
    );
    expect(count(container, 'thump')).toBe(0);
  });
});
