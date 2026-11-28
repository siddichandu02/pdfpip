import { act, fireEvent, render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { afterEach, vi } from 'vitest';
import { Pettable } from './Pettable';
import { PETS_FOR_FLIP } from './pets';

const playSound = vi.fn();
vi.mock('../../lib/sound', () => ({ playSound: (...a: unknown[]) => playSound(...a) }));

afterEach(() => {
  playSound.mockReset();
  vi.useRealTimers();
});

const setup = () =>
  render(
    <MotionConfig reducedMotion="always">
      <Pettable>{({ flipping }) => <span>{flipping ? 'flipping' : 'sitting'}</span>}</Pettable>
    </MotionConfig>,
  );

describe('Pettable', () => {
  it('floats a heart and pops on each pet', () => {
    const { container } = setup();
    fireEvent.click(screen.getByTestId('pet-pip'));
    expect(container.querySelectorAll('[data-part="heart"]')).toHaveLength(1);
    expect(playSound).toHaveBeenCalledWith('pop');
  });

  it('flips after a quick burst of pets, then settles', () => {
    vi.useFakeTimers();
    setup();
    const pip = screen.getByTestId('pet-pip');
    for (let i = 0; i < PETS_FOR_FLIP - 1; i++) fireEvent.click(pip);
    expect(screen.getByText('sitting')).toBeInTheDocument();
    fireEvent.click(pip);
    expect(screen.getByText('flipping')).toBeInTheDocument();
    expect(pip).toHaveAttribute('data-flipping', 'true');
    expect(playSound).toHaveBeenLastCalledWith('chime');
    act(() => vi.advanceTimersByTime(1200));
    expect(screen.getByText('sitting')).toBeInTheDocument();
  });
});
