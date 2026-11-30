import { render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { CardsScene } from './CardsScene';

const count = (c: HTMLElement, part: string) => c.querySelectorAll(`[data-part="${part}"]`).length;

describe('CardsScene', () => {
  it('moves cards from the mess to the pile as progress grows', () => {
    const { container, rerender } = render(<CardsScene progress={0} />);
    const scene = screen.getByTestId('cards-scene');
    expect(scene).toHaveAttribute('data-landed', '0');
    expect(count(container, 'card-mess')).toBe(6);
    expect(count(container, 'card-pile')).toBe(0);

    rerender(<CardsScene progress={0.5} />);
    expect(scene).toHaveAttribute('data-landed', '3');
    expect(count(container, 'card-mess')).toBe(3);
    expect(count(container, 'card-pile')).toBe(3);
    expect(container.querySelector('[data-part="pile-count"]')).toHaveTextContent('3');

    rerender(<CardsScene progress={1} />);
    expect(count(container, 'card-mess')).toBe(0);
    expect(count(container, 'card-pile')).toBe(6);
    expect(scene).toHaveAttribute('data-act', 'finale');
  });

  it('ignores progress outside 0 to 1', () => {
    const { rerender } = render(<CardsScene progress={-2} />);
    expect(screen.getByTestId('cards-scene')).toHaveAttribute('data-landed', '0');
    rerender(<CardsScene progress={Number.NaN} />);
    expect(screen.getByTestId('cards-scene')).toHaveAttribute('data-landed', '0');
    rerender(<CardsScene progress={3} cards={4} />);
    expect(screen.getByTestId('cards-scene')).toHaveAttribute('data-landed', '4');
  });

  it('has Pip riffling until done, then cheering', () => {
    const { container, rerender } = render(<CardsScene progress={0.2} />);
    expect(container.querySelector('[data-pose="hold"]')).not.toBeNull();
    expect(container.querySelector('[data-part="riffle"]')).toHaveAttribute(
      'data-riffling',
      'true',
    );
    expect(count(container, 'riffle-card')).toBe(4);
    rerender(<CardsScene progress={1} />);
    expect(container.querySelector('[data-pose="celebrate"]')).not.toBeNull();
    expect(count(container, 'riffle')).toBe(0);
  });

  it('shows the user pages on the cards', () => {
    const { container } = render(<CardsScene progress={0.5} thumbs={['blob:a', 'blob:b']} />);
    const hrefs = [...container.querySelectorAll('image')].map((i) => i.getAttribute('href'));
    expect(hrefs).toContain('blob:a');
    expect(hrefs).toContain('blob:b');
  });

  it('keeps still with reduced motion', () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <CardsScene progress={0.4} />
      </MotionConfig>,
    );
    expect(container.querySelector('[data-part="riffle"]')).toHaveAttribute(
      'data-riffling',
      'false',
    );
    expect(count(container, 'riffle-card')).toBe(0);
  });
});
