import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { PencilScene } from './PencilScene';

const rows = (c: HTMLElement) =>
  [...c.querySelectorAll('[data-part="row"]')].map((r) => r.getAttribute('data-done'));

describe('PencilScene', () => {
  it('fills the form row by row, then ticks the box', () => {
    const { container, rerender } = render(<PencilScene progress={0} />);
    const scene = screen.getByTestId('pencil-scene');
    expect(scene).toHaveAttribute('data-written', '0');
    expect(rows(container)).toEqual(['false', 'false', 'false']);

    rerender(<PencilScene progress={0.45} />);
    expect(rows(container)).toEqual(['true', 'true', 'false']);

    rerender(<PencilScene progress={0.9} />);
    expect(scene).toHaveAttribute('data-act', 'press');
    expect(scene).toHaveAttribute('data-written', '4');

    rerender(<PencilScene progress={1} />);
    expect(scene).toHaveAttribute('data-act', 'finale');
    expect(container.querySelector('[data-pose="celebrate"]')).not.toBeNull();
  });

  it('melts the field boxes only when the answers are locked in', () => {
    const { rerender } = render(<PencilScene progress={0.95} flatten />);
    const scene = screen.getByTestId('pencil-scene');
    expect(scene).toHaveAttribute('data-flat', 'true');
    rerender(<PencilScene progress={0.95} />);
    expect(scene).toHaveAttribute('data-flat', 'false');
    rerender(<PencilScene progress={0.4} flatten />);
    expect(scene).toHaveAttribute('data-flat', 'false');
  });

  it('shows the real page and survives odd progress', () => {
    const { container, rerender } = render(<PencilScene progress={Number.NaN} thumb="blob:a" />);
    expect(screen.getByTestId('pencil-scene')).toHaveAttribute('data-written', '0');
    expect(container.querySelector('image')).toHaveAttribute('href', 'blob:a');
    rerender(<PencilScene progress={4} />);
    expect(screen.getByTestId('pencil-scene')).toHaveAttribute('data-act', 'finale');
  });

  it('keeps the pencil calm with reduced motion', () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <PencilScene progress={0.1} />
      </MotionConfig>,
    );
    expect(container.querySelector('[data-part="pencil"]')).toHaveAttribute(
      'data-writing',
      'false',
    );
  });
});
