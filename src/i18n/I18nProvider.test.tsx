import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useI18n } from './context';
import { I18nProvider } from './I18nProvider';
import { loadMessages } from './load';

function Probe() {
  const { t, tn, locale, setLocale } = useI18n();
  return (
    <div>
      <p data-testid="text">{t('home.allTools')}</p>
      <p data-testid="count">{tn('browser.count', 3)}</p>
      <button type="button" onClick={() => setLocale('hi')}>
        hi
      </button>
      <button type="button" onClick={() => setLocale('en')}>
        en
      </button>
      <span data-testid="locale">{locale}</span>
    </div>
  );
}

afterEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'en';
});

describe('I18nProvider', () => {
  it('starts in English and switches once the wording arrives', async () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(screen.getByTestId('text')).toHaveTextContent('All tools');
    act(() => screen.getByText('hi').click());
    await waitFor(() => expect(screen.getByTestId('text')).toHaveTextContent('सभी टूल'));
    expect(screen.getByTestId('count')).toHaveTextContent('3 टूल');
    expect(document.documentElement.lang).toBe('hi');
    expect(localStorage.getItem('pdfpip:language')).toBe('hi');
    act(() => screen.getByText('en').click());
    expect(screen.getByTestId('text')).toHaveTextContent('All tools');
    expect(document.documentElement.lang).toBe('en');
  });

  it('starts straight in a language that is already loaded', async () => {
    await loadMessages('es');
    render(
      <I18nProvider initial="es">
        <Probe />
      </I18nProvider>,
    );
    expect(screen.getByTestId('text')).toHaveTextContent('Todas las herramientas');
    expect(screen.getByTestId('locale')).toHaveTextContent('es');
  });
});
