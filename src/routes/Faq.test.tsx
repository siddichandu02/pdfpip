import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadMessages } from '../i18n/load';
import { renderApp } from '../test/renderApp';

describe('faq page', () => {
  it('opens and closes answers', async () => {
    renderApp('/faq');
    const first = await screen.findByRole(
      'button',
      { name: 'Are my files uploaded anywhere?' },
      { timeout: 5000 },
    );
    expect(first).toHaveAttribute('aria-expanded', 'true');
    const offline = screen.getByRole('button', { name: 'Does it work offline?' });
    expect(offline).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(offline);
    expect(offline).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('region', { name: 'Does it work offline?' })).toHaveTextContent(
      /after your first visit/i,
    );
  });

  it('filters questions and says when nothing matches', async () => {
    renderApp('/faq');
    const search = await screen.findByRole(
      'searchbox',
      { name: 'Search the questions' },
      { timeout: 5000 },
    );
    await userEvent.type(search, 'heic');
    expect(screen.getByText('1 question matches.')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Does it work with iPhone photos?' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Is it really free?' })).toBeNull();
    await userEvent.clear(search);
    await userEvent.type(search, 'zebra');
    expect(screen.getByText('No question matches that.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show every question' }));
    expect(screen.getByRole('button', { name: 'Is it really free?' })).toBeInTheDocument();
  });

  it('asks and searches in Spanish', async () => {
    await loadMessages('es');
    renderApp('/faq', 'es');
    expect(
      await screen.findByRole(
        'button',
        { name: '¿Se suben mis archivos a algún sitio?' },
        { timeout: 5000 },
      ),
    ).toHaveAttribute('aria-expanded', 'true');
    const search = screen.getByRole('searchbox', { name: 'Busca en las preguntas' });
    // Accents are optional, and the English search words still work.
    await userEvent.type(search, 'contrasena');
    expect(screen.getByText('1 pregunta coincide.')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: '¿Puede abrir un PDF con contraseña?' }),
    ).toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, 'free');
    expect(screen.getByRole('region', { name: '¿De verdad es gratis?' })).toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, 'cebra');
    expect(screen.getByText(/Aquí no hay nada sobre «cebra»\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'pregunta en GitHub' })).toBeInTheDocument();
    document.documentElement.lang = 'en';
  });
});
