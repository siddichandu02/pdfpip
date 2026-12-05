import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { FrameScene } from './FrameScene';

const scene = () => screen.getByTestId('frame-scene');
const parts = (name: string) => scene().querySelectorAll(`[data-part="${name}"]`);

describe('FrameScene', () => {
  it('puts the frame on side by side, then hangs the picture', () => {
    const { rerender } = render(<FrameScene progress={0} />);
    expect(scene()).toHaveAttribute('data-act', 'intro');
    expect(parts('frame-side')).toHaveLength(0);
    expect(parts('pile')[0]?.children).toHaveLength(4);
    rerender(<FrameScene progress={0.35} />);
    expect(scene()).toHaveAttribute('data-sides', '2');
    expect(parts('pile')[0]?.children).toHaveLength(2);
    expect(parts('hammer')).toHaveLength(1);
    rerender(<FrameScene progress={0.9} />);
    expect(parts('frame-side')).toHaveLength(4);
    expect(scene()).toHaveAttribute('data-hung', 'false');
    rerender(<FrameScene progress={1} />);
    expect(scene()).toHaveAttribute('data-act', 'finale');
    expect(scene()).toHaveAttribute('data-hung', 'true');
    expect(parts('hammer')).toHaveLength(0);
  });

  it('frames the real screenshot', () => {
    render(<FrameScene progress={0.5} photo="blob:shot" />);
    expect(scene().querySelector('image')).toHaveAttribute('href', 'blob:shot');
  });

  it('survives odd progress and reduced motion', () => {
    render(
      <MotionConfig reducedMotion="always">
        <FrameScene progress={Number.NaN} />
      </MotionConfig>,
    );
    expect(scene()).toHaveAttribute('data-sides', '0');
  });
});
