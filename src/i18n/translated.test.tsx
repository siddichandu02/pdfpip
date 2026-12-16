import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { closeOverlay } from '../components/palette/store';
import { renderApp } from '../test/renderApp';
import { loadMessages } from './load';

// The palette sheet is its own lazy chunk. Compile it once up front, with its
// own time limit, so a busy machine does not eat into a test's.
beforeAll(async () => {
  await import('../components/palette/CommandPalette');
}, 60_000);

afterEach(() => {
  // The open sheet lives in a shared store, so one test's palette must not
  // still be open in the next.
  act(() => closeOverlay());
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

  // The sheet is its own lazy chunk; on a busy run loading it eats most of the default budget.
  it('searches the command palette in Spanish, English words included', async () => {
    const user = userEvent.setup();
    await loadMessages('es');
    renderApp('/', 'es');
    await screen.findByRole('heading', { level: 1 });
    await user.keyboard('{Control>}k{/Control}');
    const sheet = await screen.findByRole(
      'dialog',
      { name: 'Buscar herramientas y acciones' },
      { timeout: 12_000 },
    );
    expect(within(sheet).getByText('Acciones')).toBeInTheDocument();
    await user.keyboard('merge');
    const first = within(sheet).getAllByRole('option')[0];
    expect(first).toHaveTextContent('Unir PDF');
    await user.clear(within(sheet).getByRole('combobox'));
    await user.keyboard('zzqq');
    expect(within(sheet).getByText('Todavía no hay nada llamado “zzqq”')).toBeInTheDocument();
  }, 30_000);

  it('offers tools for a dropped file in Spanish', async () => {
    const user = userEvent.setup();
    await loadMessages('es');
    renderApp('/', 'es');
    await screen.findByRole('heading', { level: 1 });
    expect(
      screen.getByRole('button', { name: /Suelta un archivo para empezar/ }),
    ).toBeInTheDocument();
    const pdf = new File(['%PDF-1.4'], 'notas.pdf', { type: 'application/pdf' });
    const photo = new File(['x'], 'playa.jpg', { type: 'image/jpeg' });
    await user.upload(screen.getByTestId('hero-file-input'), [pdf, photo]);
    expect(
      await screen.findByRole('heading', { name: '¿Qué hacemos con esto?' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('hero-drop-file')).toHaveTextContent(
      /^1 PDF y 1 imagen, .+ en total$/,
    );
    expect(screen.getByRole('button', { name: 'Elegir otro' })).toBeInTheDocument();
  });

  it('names a file type it cannot open in Hindi', async () => {
    const user = userEvent.setup({ applyAccept: false });
    await loadMessages('hi');
    renderApp('/', 'hi');
    await screen.findByRole('heading', { level: 1 });
    await user.upload(screen.getByTestId('hero-file-input'), new File(['x'], 'a.docx'));
    expect(await screen.findByRole('alert')).toHaveTextContent('DOCX फ़ाइलें अभी नहीं खुल सकतीं।');
  });

  it('tells the file story in Hindi', async () => {
    await loadMessages('hi');
    renderApp('/', 'hi');
    const story = await screen.findByRole('region', { name: 'आपकी फ़ाइल के साथ क्या होता है' });
    expect(within(story).getByRole('list', { name: 'तीन कदम' })).toBeInTheDocument();
    expect(within(story).getAllByText('काम आपका डिवाइस करता है').length).toBeGreaterThan(0);
    expect(within(story).getByRole('button', { name: /कहानी/ })).toBeInTheDocument();
  });

  it('shows the lost page and nearby tools in Spanish', async () => {
    await loadMessages('es');
    renderApp('/merg', 'es');
    expect(
      await screen.findByRole('heading', { name: 'Esta página se dobló y desapareció.' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Unir PDF/ })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Volver a todas las herramientas' }),
    ).toBeInTheDocument();
    const ball = screen.getByRole('button', { name: 'Desplegar la hoja arrugada' });
    await userEvent.setup().click(ball);
    expect(ball).toHaveAccessibleName('Volver a arrugar la hoja');
  });

  it('lists the keyboard shortcuts in Spanish', async () => {
    await Promise.all([loadMessages('es'), import('../components/palette/ShortcutsSheet')]);
    const user = userEvent.setup();
    renderApp('/', 'es');
    await screen.findByRole('heading', { level: 1 });
    await user.keyboard('?');
    const sheet = await screen.findByRole(
      'dialog',
      { name: 'Atajos de teclado' },
      { timeout: 5000 },
    );
    expect(within(sheet).getByText('Buscar herramientas y acciones')).toBeInTheDocument();
    expect(within(sheet).getByText('Girar a la derecha')).toBeInTheDocument();
    expect(within(sheet).getByText('+ flechas')).toBeInTheDocument();
    expect(within(sheet).getByRole('region', { name: 'Lista de atajos' })).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('lists the keyboard shortcuts in Hindi', async () => {
    await Promise.all([loadMessages('hi'), import('../components/palette/ShortcutsSheet')]);
    const user = userEvent.setup();
    renderApp('/', 'hi');
    await screen.findByRole('heading', { level: 1 });
    await user.keyboard('?');
    const sheet = await screen.findByRole('dialog', { name: 'कीबोर्ड शॉर्टकट' }, { timeout: 5000 });
    expect(within(sheet).getByRole('heading', { name: 'पेज घुमाएं' })).toBeInTheDocument();
    expect(within(sheet).getByText('स्क्रॉल')).toBeInTheDocument();
  });
});
