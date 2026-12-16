import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadMessages } from '../../i18n/load';
import { renderApp } from '../../test/renderApp';
import { TOOLS } from '../../tools';
import { TOUR_KEY } from './firstVisit';

// The shared test setup switches the tour off; this file is about the tour.
vi.unmock('./firstVisit');

beforeEach(() => {
  localStorage.removeItem(TOUR_KEY);
});

afterEach(() => {
  localStorage.removeItem(TOUR_KEY);
});

const tour = () => screen.findByRole('dialog', {}, { timeout: 4000 });

describe('home tour', () => {
  it('walks through three stops on a first visit and does not come back', async () => {
    const first = renderApp('/');
    let card = await tour();
    expect(screen.getByTestId('home-tour')).toHaveAttribute('data-stop', 'drop');
    expect(card).toHaveAccessibleName('Drop a file here');
    expect(card).toHaveTextContent('1 of 3');
    expect(within(card).getByRole('heading')).toHaveFocus();

    await userEvent.click(within(card).getByRole('button', { name: 'Next' }));
    card = screen.getByRole('dialog');
    expect(card).toHaveAccessibleName('Or pick a tool yourself');
    expect(card).toHaveTextContent(`All ${TOOLS.length} tools live on these shelves`);

    await userEvent.click(within(card).getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Drop a file here');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    card = screen.getByRole('dialog');
    expect(card).toHaveAccessibleName('Check it for yourself');
    expect(card).toHaveTextContent('3 of 3');

    await userEvent.click(within(card).getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem(TOUR_KEY)).toBe('done');
    first.unmount();

    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderApp('/');
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.queryByTestId('home-tour')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('can be skipped with Escape', async () => {
    renderApp('/');
    await tour();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem(TOUR_KEY)).toBe('done');
  });

  it('plays again from "Show me around" on another page', async () => {
    localStorage.setItem(TOUR_KEY, 'done');
    renderApp('/faq');
    await userEvent.click(await screen.findByRole('button', { name: 'Show me around' }));
    expect(await tour()).toHaveAccessibleName('Drop a file here');
    await userEvent.click(screen.getByRole('button', { name: 'Skip tour' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('speaks Spanish', async () => {
    await loadMessages('es');
    renderApp('/', 'es');
    const card = await tour();
    expect(card).toHaveAccessibleName('Suelta un archivo aquí');
    expect(card).toHaveTextContent('1 de 3');
    expect(within(card).getByRole('button', { name: 'Siguiente' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Saltar la guía' })).toBeInTheDocument();
  });
});
