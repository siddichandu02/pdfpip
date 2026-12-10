import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { canFill } from './pilots/paintPlan';
import { PaintScene } from './PaintScene';

const scene = () => screen.getByTestId('paint-scene');
const parts = (name: string) => scene().querySelectorAll(`[data-part="${name}"]`);
const COLORS = ['#d62828', '#14837b', '#ffe347', '#14213d'];

describe('PaintScene', () => {
  it('fills one can after another, then fans out the chips', () => {
    const { rerender } = render(<PaintScene progress={0} colors={COLORS} />);
    expect(scene()).toHaveAttribute('data-act', 'intro');
    expect(scene()).toHaveAttribute('data-cans', '4');
    expect(parts('lid')).toHaveLength(0);
    rerender(<PaintScene progress={0.5} colors={COLORS} />);
    expect(scene()).toHaveAttribute('data-act', 'action');
    expect(scene()).toHaveAttribute('data-full', '1');
    expect(parts('drop')).toHaveLength(1);
    expect(parts('bucket')).toHaveLength(1);
    rerender(<PaintScene progress={1} colors={COLORS} />);
    expect(scene()).toHaveAttribute('data-act', 'finale');
    expect(parts('lid')).toHaveLength(4);
    expect(parts('chips')[0]?.querySelectorAll('rect[fill="#14837b"]')).toHaveLength(1);
    expect(parts('bucket')).toHaveLength(0);
  });

  it('pours the real colours and shows the real photo', () => {
    render(<PaintScene progress={0.3} colors={COLORS} photo="blob:sunset" />);
    expect(scene().querySelector('image')).toHaveAttribute('href', 'blob:sunset');
    expect(parts('can')[0]?.querySelector('rect[fill="#d62828"]')).not.toBeNull();
  });

  it('keeps cans in step with progress', () => {
    expect(canFill(0, 0, 4)).toBe(0);
    expect(canFill(0.2, 0, 4)).toBeGreaterThan(0);
    expect(canFill(0.2, 1, 4)).toBe(0);
    expect(canFill(0.94, 3, 4)).toBe(1);
    expect(canFill(1, 5, 6)).toBe(1);
  });

  it('survives odd progress, no colours and reduced motion', () => {
    render(
      <MotionConfig reducedMotion="always">
        <PaintScene progress={Number.NaN} colors={[]} />
      </MotionConfig>,
    );
    expect(scene()).toHaveAttribute('data-full', '0');
    expect(scene()).toHaveAttribute('data-cans', '5');
  });
});
