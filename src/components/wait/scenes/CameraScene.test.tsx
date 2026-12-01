import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { CameraScene } from './CameraScene';

const prints = (c: HTMLElement) =>
  [...c.querySelectorAll('[data-part="print"]')].map((p) => p.getAttribute('data-page'));

describe('CameraScene', () => {
  it('pegs a print to the line for each page as progress grows', () => {
    const { container, rerender } = render(<CameraScene progress={0} />);
    const scene = screen.getByTestId('camera-scene');
    expect(scene).toHaveAttribute('data-shots', '0');
    expect(prints(container)).toEqual([]);

    rerender(<CameraScene progress={0.6} />);
    expect(scene).toHaveAttribute('data-shots', '3');
    expect(prints(container)).toEqual(['1', '2', '3']);
    expect(container.querySelector('[data-part="stand-page"]')).toHaveAttribute('data-page', '4');

    rerender(<CameraScene progress={1} />);
    expect(scene).toHaveAttribute('data-act', 'finale');
    expect(container.querySelector('[data-pose="celebrate"]')).not.toBeNull();
    expect(container.querySelector('[data-part="flash"]')).toBeNull();
  });

  it('uses the real page numbers, at most eight prints', () => {
    const { container } = render(
      <CameraScene progress={1} pages={[2, 4, 6, 8, 10, 12, 14, 16, 18, 20]} />,
    );
    expect(prints(container)).toEqual(['2', '4', '6', '8', '10', '12', '14', '16']);
  });

  it('ignores progress outside 0 to 1', () => {
    const { rerender } = render(<CameraScene progress={Number.NaN} />);
    expect(screen.getByTestId('camera-scene')).toHaveAttribute('data-shots', '0');
    rerender(<CameraScene progress={3} pages={[1, 2]} />);
    expect(screen.getByTestId('camera-scene')).toHaveAttribute('data-shots', '2');
  });

  it('shows the user page on the stand and prints', () => {
    const { container } = render(<CameraScene progress={0.4} thumb="blob:first" />);
    const hrefs = [...container.querySelectorAll('image')].map((i) => i.getAttribute('href'));
    expect(hrefs.filter((h) => h === 'blob:first').length).toBeGreaterThan(1);
  });

  it('flashes while shooting, but not with reduced motion', () => {
    const { container } = render(<CameraScene progress={0.2} />);
    expect(container.querySelector('[data-part="flash"]')).not.toBeNull();
    const calm = render(
      <MotionConfig reducedMotion="always">
        <CameraScene progress={0.2} />
      </MotionConfig>,
    );
    expect(calm.container.querySelector('[data-part="flash"]')).toBeNull();
  });
});
