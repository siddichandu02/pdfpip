import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { BoardScene } from './BoardScene';

const scene = () => screen.getByTestId('board-scene');
const parts = (name: string) => scene().querySelectorAll(`[data-part="${name}"]`);

describe('BoardScene', () => {
  it('pins up photo after photo and lights the string', () => {
    const { rerender } = render(<BoardScene progress={0} />);
    expect(parts('pinned-photo')).toHaveLength(0);
    expect(parts('held-photo')).toHaveLength(1);
    expect(scene()).toHaveAttribute('data-lit', '0');
    rerender(<BoardScene progress={0.5} />);
    expect(scene()).toHaveAttribute('data-pinned', '3');
    expect(parts('pin')).toHaveLength(3);
    rerender(<BoardScene progress={1} />);
    expect(scene()).toHaveAttribute('data-act', 'finale');
    expect(parts('pinned-photo')).toHaveLength(6);
    expect(parts('held-photo')).toHaveLength(0);
    expect(scene().querySelectorAll('[data-part="bulb"][data-on="true"]')).toHaveLength(9);
  });

  it('hangs the real photos in turn', () => {
    render(<BoardScene progress={1} photos={['blob:a', 'blob:b']} />);
    const hrefs = [...scene().querySelectorAll('image')].map((el) => el.getAttribute('href'));
    expect(hrefs).toEqual(['blob:a', 'blob:b', 'blob:a', 'blob:b', 'blob:a', 'blob:b']);
  });

  it('survives odd progress and reduced motion', () => {
    render(
      <MotionConfig reducedMotion="always">
        <BoardScene progress={Number.NaN} />
      </MotionConfig>,
    );
    expect(scene()).toHaveAttribute('data-pinned', '0');
  });
});
