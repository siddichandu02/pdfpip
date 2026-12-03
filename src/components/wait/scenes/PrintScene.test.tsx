import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { PrintScene } from './PrintScene';

const scene = () => screen.getByTestId('print-scene');

describe('PrintScene', () => {
  it('sends every photo under the drum as the work moves on', () => {
    const { rerender } = render(<PrintScene progress={0} />);
    expect(scene()).toHaveAttribute('data-printed', '0');
    expect(scene().querySelector('[data-part="drum"]')).toHaveAttribute('data-turning', 'true');
    rerender(<PrintScene progress={0.6} />);
    expect(scene()).toHaveAttribute('data-printed', '2');
    rerender(<PrintScene progress={1} />);
    expect(scene()).toHaveAttribute('data-printed', '4');
    expect(scene()).toHaveAttribute('data-act', 'finale');
    expect(scene().querySelector('[data-part="drum"]')).toHaveAttribute('data-turning', 'false');
  });

  it('prints the real mark on the real photos', () => {
    render(<PrintScene progress={0.5} photos={['blob:a', 'blob:b']} mark="blob:mark" tiled />);
    const hrefs = (sel: string) =>
      [...scene().querySelectorAll(`${sel} image`)].map((el) => el.getAttribute('href'));
    expect(hrefs('[data-part="print-photo"]')).toEqual(['blob:a', 'blob:b', 'blob:a', 'blob:b']);
    expect(new Set(hrefs('[data-part="print-mark"]'))).toEqual(new Set(['blob:mark']));
    expect(hrefs('[data-part="print-mark"]').length).toBeGreaterThan(4);
  });

  it('keeps still with reduced motion and survives odd progress', () => {
    render(
      <MotionConfig reducedMotion="always">
        <PrintScene progress={Number.NaN} />
      </MotionConfig>,
    );
    expect(scene()).toHaveAttribute('data-printed', '0');
    expect(scene().querySelector('[data-part="drum"]')).toHaveAttribute('data-turning', 'false');
  });
});
