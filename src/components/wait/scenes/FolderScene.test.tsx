import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { FolderScene } from './FolderScene';

const part = (c: HTMLElement, name: string) => c.querySelector(`[data-part="${name}"]`);

describe('FolderScene', () => {
  it('peels, writes and sticks the label as progress grows', () => {
    const { container, rerender } = render(<FolderScene progress={0} title="Summer trip" />);
    const scene = screen.getByTestId('folder-scene');
    expect(scene).toHaveAttribute('data-act', 'peel');
    expect(part(container, 'old-label')).not.toBeNull();
    expect(part(container, 'new-label')).toBeNull();

    rerender(<FolderScene progress={0.57} title="Summer trip" />);
    expect(scene).toHaveAttribute('data-act', 'write');
    const half = scene.getAttribute('data-written') ?? '';
    expect(half.length).toBeGreaterThan(0);
    expect(half.length).toBeLessThan('Summer trip'.length);
    expect(part(container, 'marker')).toHaveAttribute('data-writing', 'true');

    rerender(<FolderScene progress={0.9} title="Summer trip" />);
    expect(scene).toHaveAttribute('data-act', 'stick');
    expect(part(container, 'label-text')?.textContent).toBe('Summer trip');
    expect(part(container, 'new-label')).toHaveAttribute('data-stuck', 'true');

    rerender(<FolderScene progress={1} title="Summer trip" />);
    expect(scene).toHaveAttribute('data-act', 'finale');
    expect(container.querySelector('[data-pose="celebrate"]')).not.toBeNull();
  });

  it('leaves a blank label with a tick after a wipe', () => {
    const { container } = render(<FolderScene progress={1} wiped />);
    expect(part(container, 'label-text')).toBeNull();
    expect(part(container, 'clean-tick')).not.toBeNull();
  });

  it('ignores progress outside 0 to 1', () => {
    const { rerender } = render(<FolderScene progress={Number.NaN} />);
    expect(screen.getByTestId('folder-scene')).toHaveAttribute('data-act', 'peel');
    rerender(<FolderScene progress={5} />);
    expect(screen.getByTestId('folder-scene')).toHaveAttribute('data-act', 'finale');
  });

  it('shows the user page peeking out', () => {
    const { container } = render(<FolderScene progress={0.2} thumb="blob:first" />);
    const hrefs = [...container.querySelectorAll('image')].map((i) => i.getAttribute('href'));
    expect(hrefs).toContain('blob:first');
  });

  it('keeps the marker still with reduced motion', () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <FolderScene progress={0.5} title="Plan" />
      </MotionConfig>,
    );
    expect(part(container, 'marker')).toHaveAttribute('data-writing', 'false');
  });
});
