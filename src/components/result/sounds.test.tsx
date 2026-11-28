import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DoneCard } from './DoneCard';
import { ErrorCard } from './ErrorCard';

const playSound = vi.hoisted(() => vi.fn());
vi.mock('../../lib/sound', () => ({ playSound }));

describe('result sounds', () => {
  it('a finished job chimes', () => {
    playSound.mockClear();
    render(
      <DoneCard
        accent="violet"
        title="Merged"
        fileName="out.pdf"
        blob={new Blob(['x'])}
        details="1 file"
      />,
    );
    expect(playSound).toHaveBeenCalledWith('chime');
  });

  it('a failed job bonks', () => {
    playSound.mockClear();
    render(<ErrorCard title="Failed" message="Oops." onRetry={vi.fn()} onBack={vi.fn()} />);
    expect(playSound).toHaveBeenCalledWith('bonk');
  });
});
