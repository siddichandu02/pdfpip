import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { BlocksScene } from './BlocksScene';

const scene = () => screen.getByTestId('blocks-scene');
const blocks = () => scene().querySelectorAll('[data-part="block"]').length;

describe('BlocksScene', () => {
  it('lays the blocks as the work moves on, scans the wall, then ticks it off', () => {
    const { rerender } = render(<BlocksScene progress={0} />);
    expect(blocks()).toBe(0);
    rerender(<BlocksScene progress={0.4} />);
    const some = blocks();
    expect(some).toBeGreaterThan(5);
    expect(some).toBeLessThan(25);
    expect(scene()).toHaveAttribute('data-act', 'build');

    rerender(<BlocksScene progress={0.85} logo="data:image/png;base64,AA" />);
    expect(blocks()).toBe(25);
    expect(scene()).toHaveAttribute('data-act', 'scan');
    expect(scene().querySelector('[data-part="beam"]')).not.toBeNull();
    expect(scene().querySelector('[data-part="logo"] image')).not.toBeNull();

    rerender(<BlocksScene progress={1} />);
    expect(scene().querySelector('[data-part="tick"]')).not.toBeNull();
    expect(scene().querySelector('[data-pose="celebrate"]')).not.toBeNull();
  });

  it('draws the code it is given, in its colours', () => {
    render(
      <BlocksScene
        progress={1}
        ink="#123456"
        grid={{ size: 21, dark: (r, c) => r === 0 && c === 0 }}
      />,
    );
    const drawn = [...scene().querySelectorAll('[data-part="block"] > path')]
      .map((el) => el.getAttribute('d'))
      .filter(Boolean);
    expect(drawn).toHaveLength(1);
    expect(scene().querySelector('[data-part="block"] > path')).toHaveAttribute('fill', '#123456');
  });

  it('survives odd progress and reduced motion', () => {
    render(
      <MotionConfig reducedMotion="always">
        <BlocksScene progress={Number.NaN} />
      </MotionConfig>,
    );
    expect(blocks()).toBe(0);
  });
});
