import { act, fireEvent, render, screen } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { afterEach, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { PipDash } from './PipDash';

const playSound = vi.fn();
vi.mock('../../lib/sound', () => ({ playSound: (...a: unknown[]) => playSound(...a) }));

afterEach(() => {
  playSound.mockReset();
  vi.useRealTimers();
});

const type = (keys: string, target: Element | Window = window) => {
  for (const key of keys) fireEvent.keyDown(target, { key });
};

const setup = () =>
  render(
    <MotionConfig reducedMotion="always">
      <PipDash />
      <input aria-label="Name" />
    </MotionConfig>,
  );

describe('PipDash', () => {
  it('stays away until the secret word is typed', async () => {
    setup();
    type('pi');
    expect(screen.queryByTestId('pip-dash')).not.toBeInTheDocument();
    type('p');
    expect(screen.getByTestId('pip-dash')).toBeInTheDocument();
    expect(await screen.findByText('Hi! You found me.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Pip ran by to say hi.');
    expect(playSound).toHaveBeenCalledWith('chime');
  });

  it('ignores the word typed into a text field', () => {
    setup();
    const input = screen.getByRole('textbox', { name: 'Name' });
    input.focus();
    type('pip', input);
    expect(screen.queryByTestId('pip-dash')).not.toBeInTheDocument();
  });

  it('ignores shortcuts with Ctrl held', () => {
    setup();
    for (const key of 'pip') fireEvent.keyDown(window, { key, ctrlKey: true });
    expect(screen.queryByTestId('pip-dash')).not.toBeInTheDocument();
  });

  it('leaves again on its own and can be called back', () => {
    vi.useFakeTimers();
    setup();
    type('pip');
    expect(screen.getByTestId('pip-dash')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3500));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    type('pip');
    expect(screen.getByRole('status')).toHaveTextContent('Pip ran by to say hi.');
  });

  it('says hello in Spanish', async () => {
    await loadMessages('es');
    render(
      <I18nProvider initial="es">
        <MotionConfig reducedMotion="always">
          <PipDash />
        </MotionConfig>
      </I18nProvider>,
    );
    type('pip');
    expect(await screen.findByText('¡Hola! Me encontraste.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Pip pasó corriendo a saludar.');
  });
});
