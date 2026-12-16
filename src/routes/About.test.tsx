import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadMessages } from '../i18n/load';
import { BADGES_KEY } from '../lib/badges';
import { renderApp } from '../test/renderApp';

describe('about page', () => {
  it('lets you pick a tool for Pip with clicks and arrow keys', async () => {
    renderApp('/about');
    const group = await screen.findByRole(
      'radiogroup',
      { name: 'Tool for Pip' },
      { timeout: 5000 },
    );
    const merge = screen.getByRole('radio', { name: 'Merge PDF' });
    expect(merge).toBeChecked();
    expect(screen.getByRole('img', { name: 'Pip, ready for Merge PDF' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Sign PDF' }));
    expect(screen.getByRole('radio', { name: 'Sign PDF' })).toBeChecked();
    expect(screen.getByRole('link', { name: 'Open Sign PDF' })).toHaveAttribute(
      'href',
      '/tools/sign',
    );
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Compress PDF' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Compress PDF' })).toBeChecked();
    expect(group).toBeInTheDocument();
  });

  it('credits the open source it is built on', async () => {
    renderApp('/about');
    expect(await screen.findByText('pdf-lib', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Read the source on GitHub' })).toHaveAttribute(
      'href',
      expect.stringContaining('github.com'),
    );
  });

  it('shows the version with a link to what changed', async () => {
    renderApp('/about');
    const link = await screen.findByRole('link', { name: "what's new" }, { timeout: 5000 });
    expect(link).toHaveAttribute('href', expect.stringContaining('CHANGELOG.md'));
    expect(link.parentElement).toHaveTextContent(/version \d+\.\d+\.\d+/);
  });

  it('reads in Spanish, tool names and links included', async () => {
    await loadMessages('es');
    renderApp('/about', 'es');
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Herramientas pequeñas, siempre a mano.' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    const group = screen.getByRole('radiogroup', { name: 'Herramienta para Pip' });
    expect(group).toBeInTheDocument();
    expect(screen.getByText('crea y edita cada PDF')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'licencia MIT' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'novedades' }).closest('p')).toHaveTextContent(
      /Esta es la versión \d+\.\d+\.\d+ \(novedades\)\./,
    );
    document.documentElement.lang = 'en';
  });

  it("shows pip's badges and can start the count over", async () => {
    const day = new Date(2026, 11, 15).getTime();
    localStorage.setItem(
      BADGES_KEY,
      JSON.stringify({ done: 3, tools: ['merge', 'split'], earned: { first: day, merge: day } }),
    );
    renderApp('/about#badges');
    const shelf = await screen.findByRole('region', { name: 'Pip’s badges' }, { timeout: 5000 });
    expect(shelf).toHaveTextContent('2 of 6 earned');
    expect(shelf).toHaveTextContent('Earned December 15, 2026');
    expect(shelf).toHaveTextContent('3 of 10');
    expect(shelf).toHaveTextContent('2 of 5');
    await userEvent.click(screen.getByRole('button', { name: 'Start the count over' }));
    expect(shelf).toHaveTextContent('0 of 6 earned');
    expect(screen.getByText(/Badges cleared/)).toBeInTheDocument();
    expect(localStorage.getItem(BADGES_KEY)).toBeNull();
  });

  it('words the badges in Hindi', async () => {
    localStorage.removeItem(BADGES_KEY);
    await loadMessages('hi');
    renderApp('/about', 'hi');
    const shelf = await screen.findByRole('region', { name: 'Pip के बैज' }, { timeout: 5000 });
    expect(shelf).toHaveTextContent('6 में से 0 मिला');
    expect(shelf).toHaveTextContent('रात का उल्लू');
    expect(shelf).toHaveTextContent('10 में से 0');
  });
});
