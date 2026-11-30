import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderApp } from '../../test/renderApp';

const pdf = (name: string) => new File(['%PDF-1.4'], name, { type: 'application/pdf' });

describe('Pip on the drop card', () => {
  it('stands flat in its corner where there is no WebGL, hidden from screen readers', () => {
    renderApp('/');
    const stage = screen.getByTestId('pip-stage');
    expect(stage).toHaveAttribute('data-pip', 'flat');
    expect(stage).toHaveAttribute('aria-hidden', 'true');
    expect(stage).not.toHaveAttribute('tabindex');
    expect(stage).toHaveAttribute('data-mood', 'idle');
    expect(screen.queryByTestId('hero-pip-3d')).not.toBeInTheDocument();
  });

  it('turns to a mouse over the card and plays again when it leaves', () => {
    renderApp('/');
    const card = screen.getByTestId('hero-drop');
    const stage = screen.getByTestId('pip-stage');
    fireEvent.pointerEnter(card, { pointerType: 'mouse' });
    expect(stage).toHaveAttribute('data-mood', 'hover');
    fireEvent.pointerLeave(card, { pointerType: 'mouse' });
    expect(stage).toHaveAttribute('data-mood', 'idle');
  });

  it('a touch on the card is not a hover', () => {
    renderApp('/');
    fireEvent.pointerEnter(screen.getByTestId('hero-drop'), { pointerType: 'touch' });
    expect(screen.getByTestId('pip-stage')).toHaveAttribute('data-mood', 'idle');
  });

  it('reacts to a tap without opening the file picker', () => {
    renderApp('/');
    const input = screen.getByTestId('hero-file-input');
    const picked = vi.fn();
    input.addEventListener('click', picked);
    const stage = screen.getByTestId('pip-stage');
    fireEvent.click(stage);
    expect(stage).toHaveAttribute('data-mood', 'react');
    expect(picked).not.toHaveBeenCalled();
  });

  it('holds out for a dragged file and catches it on drop', async () => {
    renderApp('/');
    const card = screen.getByTestId('hero-drop');
    const stage = screen.getByTestId('pip-stage');
    const dataTransfer = { types: ['Files'], files: [pdf('a.pdf')], dropEffect: 'none' };
    fireEvent.dragEnter(card, { dataTransfer });
    expect(stage).toHaveAttribute('data-mood', 'drag');
    act(() => {
      fireEvent.drop(card, { dataTransfer });
    });
    await waitFor(() => expect(stage).toHaveAttribute('data-mood', 'caught'));
    fireEvent.click(screen.getByRole('button', { name: 'Pick another' }));
    await waitFor(() => expect(stage).toHaveAttribute('data-mood', 'idle'));
  });
});
