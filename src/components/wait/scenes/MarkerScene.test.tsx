import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { MarkerScene } from './MarkerScene';

const lines = (c: HTMLElement) =>
  [...c.querySelectorAll('[data-part="line"]')].map((r) => r.getAttribute('data-done'));

describe('MarkerScene', () => {
  it('blacks out line after line, then frames the page as a picture', () => {
    const { container, rerender } = render(<MarkerScene progress={0} />);
    const scene = screen.getByTestId('marker-scene');
    expect(lines(container)).toEqual(['false', 'false', 'false', 'false']);

    rerender(<MarkerScene progress={0.3} />);
    expect(lines(container)).toEqual(['true', 'false', 'false', 'false']);
    expect(scene).toHaveAttribute('data-framed', 'false');

    rerender(<MarkerScene progress={0.85} />);
    expect(scene).toHaveAttribute('data-act', 'frame');
    expect(scene).toHaveAttribute('data-marked', '4');
    expect(scene).toHaveAttribute('data-framed', 'true');

    rerender(<MarkerScene progress={1} />);
    expect(scene).toHaveAttribute('data-act', 'finale');
    expect(container.querySelector('[data-pose="celebrate"]')).not.toBeNull();
  });

  it('drops letters while a line is being covered', () => {
    const { container } = render(<MarkerScene progress={0.1} />);
    expect(container.querySelector('[data-part="letter"]')).not.toBeNull();
  });

  it('stays calm with reduced motion', () => {
    const { container, rerender } = render(
      <MotionConfig reducedMotion="always">
        <MarkerScene progress={0.1} />
      </MotionConfig>,
    );
    expect(container.querySelector('[data-part="letter"]')).toBeNull();
    rerender(
      <MotionConfig reducedMotion="always">
        <MarkerScene progress={0.9} />
      </MotionConfig>,
    );
    expect(container.querySelector('[data-part="gloss"]')).toBeNull();
  });

  it('shows the real page and survives odd progress', () => {
    const { container } = render(<MarkerScene progress={Number.NaN} thumb="blob:a" />);
    expect(screen.getByTestId('marker-scene')).toHaveAttribute('data-marked', '0');
    expect(container.querySelector('image')).toHaveAttribute('href', 'blob:a');
  });
});
