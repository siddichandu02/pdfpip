import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { FishingScene } from './FishingScene';

const scene = () => screen.getByTestId('fishing-scene');

describe('FishingScene', () => {
  it('catches one picture for each share of progress', () => {
    const { container, rerender } = render(<FishingScene progress={0} count={4} />);
    expect(scene()).toHaveAttribute('data-caught', '0');
    expect(container.querySelector('[data-part="catch"]')).toBeNull();
    expect(container.querySelector('[data-part="ripples"]')).not.toBeNull();

    rerender(<FishingScene progress={0.5} count={4} />);
    expect(scene()).toHaveAttribute('data-caught', '2');
    // The newest one is still flying, the one before it is in the bucket.
    expect(container.querySelectorAll('[data-part="catch"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-part="kept"]')).toHaveLength(1);
    expect(container.querySelector('[data-part="bucket-count"]')).toHaveTextContent('2');

    rerender(<FishingScene progress={1} count={4} />);
    expect(scene()).toHaveAttribute('data-act', 'finale');
    expect(container.querySelector('[data-pose="celebrate"]')).not.toBeNull();
    expect(container.querySelector('[data-part="rod-resting"]')).not.toBeNull();
    expect(container.querySelector('[data-part="catch"]')).toBeNull();
    expect(container.querySelectorAll('[data-part="kept"]')).toHaveLength(4);
  });

  it('shows the real pictures on the catches and the page as the pond', () => {
    const { container } = render(
      <FishingScene progress={1} count={3} thumb="blob:page" pictures={['blob:a', 'blob:b']} />,
    );
    const hrefs = [...container.querySelectorAll('image')].map((i) => i.getAttribute('href'));
    expect(hrefs).toContain('blob:page');
    expect(hrefs.filter((h) => h === 'blob:a')).toHaveLength(2);
    expect(hrefs).toContain('blob:b');
  });

  it('ignores odd progress and keeps the bucket to four', () => {
    const { container, rerender } = render(<FishingScene progress={Number.NaN} count={9} />);
    expect(scene()).toHaveAttribute('data-caught', '0');
    rerender(<FishingScene progress={5} count={9} />);
    expect(scene()).toHaveAttribute('data-caught', '9');
    expect(container.querySelectorAll('[data-part="kept"]')).toHaveLength(4);
  });

  it('drops the ripples and the flight with reduced motion', () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <FishingScene progress={0.5} count={2} />
      </MotionConfig>,
    );
    expect(container.querySelector('[data-part="ripples"]')).toBeNull();
    expect(container.querySelector('[data-part="catch"]')).toBeNull();
    expect(container.querySelectorAll('[data-part="kept"]')).toHaveLength(1);
  });
});
