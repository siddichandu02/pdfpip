import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { getTool, type ToolInfo } from '../../tools';
import type { BeautifySettings } from '../../workers/beautify-protocol';
import type { BeautifyJob } from '../../workers/useBeautifyJob';
import { ShotTool } from './ShotTool';

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as BeautifyJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../drop/preview', async (real) => ({
  ...(await real<typeof import('../drop/preview')>()),
  makePreview: vi.fn(async () => ({ url: null, pages: null })),
}));
vi.mock('../../workers/useBeautifyJob', () => ({
  useBeautifyJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));
// jsdom draws nothing, so stand in for the opened screenshot.
vi.mock('./useShot', async (real) => {
  const mod = await real<typeof import('./useShot')>();
  const { useEffect, useState } = await import('react');
  return {
    ...mod,
    useShot: (file: File | undefined) => {
      const [ready, setReady] = useState(false);
      useEffect(() => setReady(Boolean(file)), [file]);
      if (!file) return { status: 'none' };
      if (file.name.startsWith('bad')) return { status: 'failed', file };
      if (!ready) return { status: 'opening', file };
      const tall = file.name.includes('phone');
      return {
        status: 'open',
        file,
        shot: {
          width: tall ? 1170 : 1600,
          height: tall ? 2532 : 1000,
          canvas: document.createElement('canvas'),
        },
      };
    },
  };
});

const tool = getTool('screenshot') as ToolInfo;
const png = (name: string) => new File(['x'], name, { type: 'image/png' });
const save = () => screen.getByRole('button', { name: 'Save framed screenshot' });
const sent = () => state.start.mock.calls.at(-1) as [File[], BeautifySettings];

async function setup(file: File) {
  const user = userEvent.setup();
  render(
    <MotionConfig reducedMotion="always">
      <ShotTool tool={tool} />
    </MotionConfig>,
  );
  await user.upload(screen.getByTestId('file-input'), file);
  return user;
}

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('ShotTool', () => {
  it('starts a wide screenshot in a browser frame and sends the chosen look', async () => {
    const user = await setup(png('Screen Shot.png'));
    await screen.findByRole('heading', { name: 'Your framed screenshot' });
    expect(screen.getByRole('radio', { name: 'Light browser window' })).toBeChecked();
    expect(screen.getByRole('img', { name: /light browser window on a dusk/i })).toBeVisible();

    await user.type(screen.getByLabelText(/address bar/i), 'pdfpip.app');
    await user.click(screen.getByRole('radio', { name: 'Lagoon' }));
    await user.click(screen.getByRole('radio', { name: 'Wide 16:9' }));
    await user.click(screen.getByRole('radio', { name: 'Double' }));
    expect(screen.getByText(/× .* pixels/)).toHaveTextContent(/^\d+ × \d+ pixels$/);
    await user.click(save());

    const [files, settings] = sent();
    expect(files[0]?.name).toBe('Screen Shot.png');
    expect(settings).toMatchObject({
      scale: 2,
      type: 'image/png',
      name: 'Screen Shot-framed.png',
      look: {
        frame: 'browser',
        address: 'pdfpip.app',
        ground: { kind: 'mesh', id: 'lagoon' },
        shape: 'wide',
      },
    });
  });

  it('puts a tall screenshot in a phone and hides the address bar', async () => {
    await setup(png('phone.png'));
    await screen.findByRole('heading', { name: 'Your framed screenshot' });
    expect(screen.getByRole('radio', { name: 'Phone' })).toBeChecked();
    expect(screen.queryByLabelText(/address bar/i)).toBeNull();
  });

  it('saves a see-through background as PNG even when JPG was picked', async () => {
    const user = await setup(png('a.png'));
    await screen.findByRole('heading', { name: 'Your framed screenshot' });
    await user.click(screen.getByRole('radio', { name: 'JPG' }));
    await user.click(screen.getByRole('radio', { name: 'See-through' }));
    expect(screen.getByText('A see-through background needs PNG.')).toBeVisible();
    await user.click(save());
    expect(sent()[1]).toMatchObject({ type: 'image/png', name: 'a-framed.png' });
    await user.click(screen.getByRole('radio', { name: 'White' }));
    await user.click(save());
    expect(sent()[1]).toMatchObject({ type: 'image/jpeg', name: 'a-framed.jpg' });
  });

  it('says so when the screenshot cannot be opened', async () => {
    await setup(png('bad.png'));
    expect(await screen.findByRole('alert')).toHaveTextContent('bad.png could not be opened');
  });

  it('shows the finished picture with a download', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['x'], { type: 'image/png' }),
      name: 'a-framed.png',
      width: 1920,
      height: 1200,
      shrunk: false,
    };
    render(
      <MotionConfig reducedMotion="always">
        <ShotTool tool={tool} />
      </MotionConfig>,
    );
    expect(screen.getByRole('heading', { name: 'Your screenshot is framed' })).toBeVisible();
    expect(screen.getByText(/1920 × 1200 pixels/)).toBeVisible();
    expect(screen.getByRole('img', { name: 'The framed screenshot' })).toBeVisible();
  });
});

describe('ShotTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi', file?: File) {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MemoryRouter>
          <MotionConfig reducedMotion="always">
            <ShotTool tool={tool} />
          </MotionConfig>
        </MemoryRouter>
      </I18nProvider>,
    );
    if (file) await user.upload(screen.getByTestId('file-input'), file);
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('frames a screenshot in Spanish', async () => {
    const user = await inLocale('es', png('pantalla.png'));
    await screen.findByRole('heading', { name: 'Tu captura enmarcada' });
    expect(screen.getByRole('radio', { name: 'Ventana de navegador clara' })).toBeChecked();
    expect(
      screen.getByRole('img', {
        name: 'Vista previa: la captura en una ventana de navegador clara sobre un fondo atardecer',
      }),
    ).toBeVisible();
    expect(screen.getByLabelText(/Barra de direcciones/)).toHaveAttribute(
      'placeholder',
      'tusitio.com',
    );
    await user.click(screen.getByRole('radio', { name: 'Laguna' }));
    expect(screen.getByText('(Laguna)')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Panorámica 16:9' }));
    expect(
      screen.getByRole('radio', { name: 'Ajustada justo alrededor de la captura' }),
    ).not.toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'JPG' }));
    await user.click(screen.getByRole('radio', { name: 'Transparente' }));
    expect(screen.getByText('Un fondo transparente necesita PNG.')).toBeVisible();
    expect(screen.getByText(/× .* píxeles/)).toHaveTextContent(/^\d+ × \d+ píxeles$/);
    await user.click(screen.getByRole('button', { name: 'Guardar captura enmarcada' }));
    expect(sent()[1]).toMatchObject({
      type: 'image/png',
      look: { ground: { kind: 'clear' }, shape: 'wide' },
    });
  });

  it('says a broken screenshot could not be opened in Hindi', async () => {
    await inLocale('hi', png('bad.png'));
    expect(await screen.findByRole('alert')).toHaveTextContent('bad.png नहीं खुल सका।');
  });

  it('shows the framed picture in Hindi', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['x'], { type: 'image/png' }),
      name: 'a-framed.png',
      width: 1920,
      height: 1200,
      shrunk: true,
    };
    await inLocale('hi');
    expect(screen.getByRole('heading', { name: 'आपका स्क्रीनशॉट फ़्रेम हो गया' })).toBeVisible();
    expect(screen.getByText(/1920 × 1200 पिक्सेल/)).toHaveTextContent(
      'यह सबसे बड़ी तस्वीर है जो यह ब्राउज़र बना सकता है।',
    );
    expect(screen.getByRole('img', { name: 'फ़्रेम किया हुआ स्क्रीनशॉट' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'दूसरा स्क्रीनशॉट फ़्रेम करें' })).toBeVisible();
  });
});
