import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { LensScene } from './LensScene';

const count = () => Number(screen.getByTestId('lens-scene').getAttribute('data-letters'));

describe('LensScene', () => {
  it('lifts letters off the photo row by row, then tidies them', () => {
    const { container, rerender } = render(<LensScene progress={0} />);
    const scene = screen.getByTestId('lens-scene');
    expect(count()).toBe(0);
    expect(container.querySelector('[data-part="focus"]')).toHaveTextContent('D');

    rerender(<LensScene progress={0.4} />);
    const some = count();
    expect(some).toBeGreaterThan(8);
    expect(scene).toHaveAttribute('data-act', 'read');

    rerender(<LensScene progress={0.9} />);
    expect(count()).toBeGreaterThan(some);
    expect(scene).toHaveAttribute('data-act', 'tidy');

    rerender(<LensScene progress={1} />);
    expect(scene).toHaveAttribute('data-act', 'finale');
    expect(container.querySelector('[data-pose="celebrate"]')).not.toBeNull();
  });

  it('shows the real photo and survives odd progress', () => {
    const { container } = render(<LensScene progress={Number.NaN} thumb="blob:a" />);
    expect(count()).toBe(0);
    expect(container.querySelector('image')).toHaveAttribute('href', 'blob:a');
  });

  it('keeps the helper calm with reduced motion', () => {
    render(
      <MotionConfig reducedMotion="always">
        <LensScene progress={0.9} />
      </MotionConfig>,
    );
    expect(screen.getByTestId('lens-scene')).toHaveAttribute('data-act', 'tidy');
  });
});
