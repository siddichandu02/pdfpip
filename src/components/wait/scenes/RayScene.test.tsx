import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { RayScene } from './RayScene';
import { RAY_SIZES, zapsAt } from './pilots/rayPlan';

const scene = () => screen.getByTestId('ray-scene');
const parts = (name: string) => scene().querySelectorAll(`[data-part="${name}"]`);

describe('RayScene', () => {
  it('shrinks the picture one size per zap, then puts it in the tab', () => {
    const { rerender } = render(<RayScene progress={0} />);
    expect(scene()).toHaveAttribute('data-act', 'intro');
    expect(parts('copy')).toHaveLength(0);
    expect(parts('beam')).toHaveLength(0);
    rerender(<RayScene progress={0.3} />);
    expect(scene()).toHaveAttribute('data-zaps', '2');
    expect(parts('copy')).toHaveLength(2);
    expect(parts('beam')).toHaveLength(1);
    rerender(<RayScene progress={0.99} />);
    expect(scene()).toHaveAttribute('data-zaps', String(RAY_SIZES.length));
    expect(scene()).toHaveAttribute('data-in-tab', 'false');
    rerender(<RayScene progress={1} />);
    expect(scene()).toHaveAttribute('data-act', 'finale');
    expect(scene()).toHaveAttribute('data-in-tab', 'true');
    expect(parts('beam')).toHaveLength(0);
    // The tiniest one went into the tab, the rest stay on the shelf.
    expect(parts('copy')).toHaveLength(RAY_SIZES.length - 1);
  });

  it('never zaps backwards as progress grows', () => {
    let last = 0;
    for (let p = 0; p <= 1; p += 0.01) {
      const z = zapsAt(p);
      expect(z).toBeGreaterThanOrEqual(last);
      last = z;
    }
    expect(zapsAt(1)).toBe(RAY_SIZES.length);
  });

  it('shrinks the real picture', () => {
    render(<RayScene progress={0.5} photo="blob:logo" />);
    expect(scene().querySelector('image')).toHaveAttribute('href', 'blob:logo');
  });

  it('survives odd progress and reduced motion', () => {
    render(
      <MotionConfig reducedMotion="always">
        <RayScene progress={Number.NaN} />
      </MotionConfig>,
    );
    expect(scene()).toHaveAttribute('data-zaps', '0');
  });
});
