import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SOUND_KEY, resetSoundForTests } from '../lib/sound';
import { SoundToggle } from './SoundToggle';

beforeEach(() => {
  localStorage.clear();
  resetSoundForTests();
});

describe('SoundToggle', () => {
  it('starts off and turns sound on and off', async () => {
    const user = userEvent.setup();
    render(<SoundToggle />);
    const button = screen.getByRole('button', { name: 'Sound effects' });
    expect(button).toHaveAttribute('aria-pressed', 'false');

    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(SOUND_KEY)).toBe('on');

    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem(SOUND_KEY)).toBeNull();
  });

  it('remembers sound being on', () => {
    localStorage.setItem(SOUND_KEY, 'on');
    render(<SoundToggle />);
    expect(screen.getByRole('button', { name: 'Sound effects' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
