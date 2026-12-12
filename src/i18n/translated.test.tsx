import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { loadMessages } from './load';

afterEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'en';
});

describe('the app in another language', () => {
  it('shows the home page and footer in Spanish', async () => {
    await loadMessages('es');
    renderApp('/', 'es');
    expect(
      await screen.findByRole('heading', { level: 1, name: /herramientas de PDF e imagen/ }),
    ).toBeInTheDocument();
    const footer = screen.getByRole('contentinfo');
    expect(
      within(footer).getByText('Tus archivos son tuyos. Nunca los vemos.'),
    ).toBeInTheDocument();
    expect(within(footer).getByRole('link', { name: 'Preguntas' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Qué pasa con tus archivos' })).toBeInTheDocument();
  });

  it('switches from the header without a reload', async () => {
    const user = userEvent.setup();
    renderApp('/about');
    await waitFor(() => expect(document.title).toBe('About | PDFPip'));
    await user.click(screen.getByRole('button', { name: 'Language: English' }));
    await user.click(screen.getByRole('menuitemradio', { name: /हिन्दी/ }));
    await waitFor(() => expect(document.title).toBe('परिचय | PDFPip'));
    expect(document.documentElement.lang).toBe('hi');
    expect(screen.getByRole('navigation', { name: 'इस साइट के बारे में' })).toBeInTheDocument();
  });
});

describe('tools in another language', () => {
  it('lists the tools on their shelves in Spanish', async () => {
    await loadMessages('es');
    renderApp('/', 'es');
    expect(
      await screen.findByRole('heading', { level: 3, name: /Ordenar páginas/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Unir PDF' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Tipo de herramienta' })).toBeInTheDocument();
  });

  it('names the tool page in Hindi', async () => {
    await loadMessages('hi');
    renderApp('/tools/merge', 'hi');
    expect(await screen.findByRole('heading', { level: 1, name: 'PDF जोड़ें' })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('PDF जोड़ें | PDFPip'));
  });
});
