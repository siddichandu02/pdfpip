import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { getTool } from '../../tools';
import type { QrLogo } from './logo';
import { QrTool } from './QrTool';

// Drawing itself is checked in the browser tests.
vi.mock('./drawQr', () => ({
  paintQr: vi.fn(),
  shootQr: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
  drawQr: vi.fn(),
}));
vi.mock('./QrPreview', () => ({
  QrPreview: ({ label }: { label?: string }) =>
    label ? <div role="img" aria-label={label} /> : null,
}));

vi.stubGlobal(
  'Worker',
  class {
    postMessage() {}
    terminate() {}
  },
);

const tool = getTool('qr-code');
if (!tool) throw new Error('no tool');
const logo: QrLogo = {
  name: 'fox.png',
  dataUrl: 'data:image/png;base64,AA',
  aspect: 1,
  image: new Image(),
};
const makeButton = () => screen.getByRole('button', { name: 'Make QR code' });

describe('QrTool', () => {
  beforeEach(() => vi.clearAllMocks());

  it('waits for words, shows the full link and lets you make the code', async () => {
    const user = userEvent.setup();
    render(<QrTool tool={tool} />);
    expect(makeButton()).toBeDisabled();
    expect(screen.getByText('Your code builds itself here as you type')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Link' }), 'example.com');
    expect(screen.getByText('Opens https://example.com')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'QR code for your link' })).toBeInTheDocument();
    expect(screen.getByText(/Print it at least 2 cm wide/)).toBeInTheDocument();
    expect(makeButton()).toBeEnabled();
  });

  it('explains a bad link and keeps each kind of content when switching', async () => {
    const user = userEvent.setup();
    render(<QrTool tool={tool} />);
    await user.type(screen.getByRole('textbox', { name: 'Link' }), 'two words');
    expect(screen.getByText(/can’t have spaces/)).toBeInTheDocument();
    expect(makeButton()).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'Wi-Fi' }));
    await user.type(screen.getByRole('textbox', { name: 'Network name' }), 'Home');
    await user.click(screen.getByRole('radio', { name: 'No password' }));
    expect(screen.queryByRole('textbox', { name: 'Password' })).not.toBeInTheDocument();
    expect(makeButton()).toBeEnabled();
    await user.click(screen.getByRole('radio', { name: 'Link' }));
    expect(screen.getByRole('textbox', { name: 'Link' })).toHaveValue('two words');
  });

  it('adds and removes a logo, and says when one will not open', async () => {
    const user = userEvent.setup();
    const readLogo = vi.fn().mockResolvedValueOnce(logo).mockRejectedValueOnce(new Error('bad'));
    render(<QrTool tool={tool} readLogo={readLogo} />);
    const input = screen.getByTestId('qr-logo-input');
    await user.upload(input, new File(['x'], 'fox.png', { type: 'image/png' }));
    await user.click(await screen.findByRole('button', { name: 'Remove logo' }));
    const add = screen.getByRole('button', { name: 'Add a logo' });
    expect(add).toHaveFocus();
    await user.upload(input, new File(['x'], 'bad.png', { type: 'image/png' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('bad.png'));
  });
});

describe('QrTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    if (!tool) throw new Error('no tool');
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <QrTool tool={tool} />
      </I18nProvider>,
    );
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('builds a Wi-Fi code in Spanish and explains a short password', async () => {
    const user = await inLocale('es');
    expect(screen.getByText('Tu código se dibuja aquí mientras escribes')).toBeInTheDocument();
    expect(screen.getByText('Escribe tu enlace para empezar.')).toBeVisible();
    await user.type(screen.getByRole('textbox', { name: 'Enlace' }), 'ejemplo');
    expect(screen.getByText(/aún no parece un enlace completo/)).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Wi-Fi' }));
    await user.type(screen.getByRole('textbox', { name: 'Nombre de la red' }), 'Casa');
    await user.type(screen.getByRole('textbox', { name: 'Contraseña' }), 'corta');
    expect(screen.getByText(/al menos 8 caracteres/)).toBeVisible();
    const make = screen.getByRole('button', { name: 'Crear código QR' });
    expect(make).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'Sin contraseña' }));
    expect(screen.getByRole('img', { name: 'Código QR de tu wifi' })).toBeInTheDocument();
    expect(make).toBeEnabled();
    await user.click(screen.getByRole('radio', { name: 'Puntos' }));
    await user.click(screen.getByRole('radio', { name: 'Bosque' }));
    expect(screen.getByText('(Bosque)')).toBeVisible();
  });

  it('warns about colours too close together in Hindi', async () => {
    const user = await inLocale('hi');
    expect(screen.getByRole('button', { name: 'लोगो जोड़ें' })).toBeVisible();
    expect(screen.getByText('PNG, JPG या WebP')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'सफ़ेद' }));
    const ink = screen.getByLabelText('कोड का रंग: अपना रंग');
    fireEvent.input(ink, { target: { value: '#ffffff' } });
    expect(screen.getByText(/रंग बहुत मिलते-जुलते/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'रंग बदलें' })).toBeVisible();
  });
});
