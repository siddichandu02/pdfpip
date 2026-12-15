import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../i18n';
import { LanguageMenu } from './LanguageMenu';

const setup = () =>
  render(
    <I18nProvider>
      <LanguageMenu />
      <button type="button">after</button>
    </I18nProvider>,
  );

afterEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'en';
});

describe('LanguageMenu', () => {
  it('opens on the language in use and lists each in its own script', async () => {
    const user = userEvent.setup();
    setup();
    const globe = screen.getByRole('button', { name: 'Language: English' });
    expect(globe).toHaveAttribute('aria-expanded', 'false');
    await user.click(globe);
    expect(screen.getByRole('menu', { name: 'Choose a language' })).toBeInTheDocument();
    const items = screen.getAllByRole('menuitemradio');
    expect(items.map((i) => i.getAttribute('lang'))).toEqual(['en', 'es', 'hi']);
    expect(items[0]).toHaveAttribute('aria-checked', 'true');
    expect(items[0]).toHaveFocus();
  });

  it('moves with arrow keys, closes on Escape and returns focus', async () => {
    const user = userEvent.setup();
    setup();
    const globe = screen.getByRole('button', { name: /Language/ });
    globe.focus();
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitemradio', { name: /Español/ })).toHaveFocus();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(screen.getByRole('menuitemradio', { name: /हिन्दी/ })).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(globe).toHaveFocus();
  });

  it('switches the language, saves it and needs no note', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: /Language/ }));
    await user.click(screen.getByRole('menuitemradio', { name: /Español/ }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Idioma: Español' })).toBeInTheDocument(),
    );
    expect(localStorage.getItem('pdfpip:language')).toBe('es');
    expect(document.documentElement.lang).toBe('es');
    await user.click(screen.getByRole('button', { name: /Idioma/ }));
    // Every screen is translated now, so the menu holds only the languages.
    expect(screen.getByRole('menu', { name: 'Elige un idioma' }).querySelector('p')).toBeNull();
  });

  it('closes when you click elsewhere', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: /Language/ }));
    await user.click(screen.getByRole('button', { name: 'after' }));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  });
});
