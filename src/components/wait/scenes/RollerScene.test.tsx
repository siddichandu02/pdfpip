import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { RollerScene } from './RollerScene';

const count = (c: HTMLElement, part: string) => c.querySelectorAll(`[data-part="${part}"]`).length;

describe('RollerScene', () => {
  it('paints page after page as progress grows', () => {
    const { container, rerender } = render(<RollerScene progress={0} pages={4} />);
    const scene = screen.getByTestId('roller-scene');
    expect(scene).toHaveAttribute('data-painted', '0');
    expect(scene).toHaveAttribute('data-act', 'action');
    expect(count(container, 'page-done')).toBe(0);
    expect(container.querySelector('[data-part="roller-arm"]')).toHaveAttribute(
      'data-rolling',
      'true',
    );

    rerender(<RollerScene progress={0.55} pages={4} />);
    expect(scene).toHaveAttribute('data-painted', '2');
    expect(count(container, 'page-done')).toBe(2);

    rerender(<RollerScene progress={1} pages={4} />);
    expect(scene).toHaveAttribute('data-act', 'finale');
    // The last page stays on the easel; the other three are on the pile.
    expect(count(container, 'page-done')).toBe(3);
    expect(container.querySelector('[data-part="roller-arm"]')).toHaveAttribute(
      'data-rolling',
      'false',
    );
  });

  it('paints the words the user chose, tiled when asked', () => {
    const { container, rerender } = render(
      <RollerScene progress={0.5} mark={{ text: 'SAMPLE', color: 'rgb(1 2 3)' }} />,
    );
    const words = () => [...container.querySelectorAll('[data-part="roller-mark"] text')];
    expect(words().map((t) => t.textContent)).toEqual(['SAMPLE']);
    expect(words()[0]).toHaveAttribute('fill', 'rgb(1 2 3)');
    rerender(<RollerScene progress={0.5} mark={{ text: 'SAMPLE', tiled: true }} />);
    expect(words().length).toBeGreaterThan(5);
  });

  it('paints a picture instead of words', () => {
    const { container } = render(<RollerScene progress={1} mark={{ picture: 'blob:logo' }} />);
    expect(container.querySelector('[data-part="roller-mark"] image')).toHaveAttribute(
      'href',
      'blob:logo',
    );
    expect(container.querySelector('[data-part="roller-mark"] text')).toBeNull();
  });

  it('keeps the roller still with reduced motion', () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <RollerScene progress={0.3} />
      </MotionConfig>,
    );
    expect(container.querySelector('[data-part="roller-arm"]')).toHaveAttribute(
      'data-rolling',
      'false',
    );
    expect(count(container, 'drip')).toBe(0);
  });

  it('ignores progress outside 0 to 1', () => {
    const { rerender } = render(<RollerScene progress={-1} />);
    expect(screen.getByTestId('roller-scene')).toHaveAttribute('data-painted', '0');
    rerender(<RollerScene progress={Number.NaN} />);
    expect(screen.getByTestId('roller-scene')).toHaveAttribute('data-painted', '0');
    rerender(<RollerScene progress={4} pages={2} />);
    expect(screen.getByTestId('roller-scene')).toHaveAttribute('data-act', 'finale');
  });
});
