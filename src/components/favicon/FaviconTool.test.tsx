import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { getTool, type ToolInfo } from '../../tools';
import type { IconsSettings } from '../../workers/icons-protocol';
import type { IconsJob } from '../../workers/useIconsJob';
import { FaviconTool } from './FaviconTool';

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as IconsJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../drop/preview', async (real) => ({
  ...(await real<typeof import('../drop/preview')>()),
  makePreview: vi.fn(async () => ({ url: null, pages: null })),
}));
vi.mock('../../workers/useIconsJob', () => ({
  useIconsJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));
// jsdom draws nothing, so stand in for the opened picture.
vi.mock('../shot/useShot', async (real) => {
  const mod = await real<typeof import('../shot/useShot')>();
  const { useEffect, useState } = await import('react');
  return {
    ...mod,
    useShot: (file: File | undefined) => {
      const [ready, setReady] = useState(false);
      useEffect(() => setReady(Boolean(file)), [file]);
      if (!file) return { status: 'none' };
      if (file.name.startsWith('bad')) return { status: 'failed', file };
      if (!ready) return { status: 'opening', file };
      const small = file.name.includes('tiny');
      const canvas = document.createElement('canvas');
      canvas.width = small ? 200 : 1000;
      canvas.height = small ? 100 : 600;
      return {
        status: 'open',
        file,
        shot: { width: canvas.width, height: canvas.height, canvas },
      };
    },
  };
});

const tool = getTool('favicon') as ToolInfo;
const png = (name: string) => new File(['x'], name, { type: 'image/png' });
const save = () => screen.getByRole('button', { name: 'Save icons' });
const sent = () => state.start.mock.calls.at(-1) as [File[], IconsSettings];

async function setup(file: File) {
  const user = userEvent.setup();
  render(
    <MotionConfig reducedMotion="always">
      <FaviconTool tool={tool} />
    </MotionConfig>,
  );
  await user.upload(screen.getByTestId('file-input'), file);
  await screen.findByRole('heading', { name: 'Your icons' });
  return user;
}

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('FaviconTool', () => {
  it('shows the icon where it lives and sends the chosen look', async () => {
    const user = await setup(png('moon-bakery_logo.png'));
    expect(screen.getByRole('img', { name: /browser tab, at real size/ })).toBeVisible();
    expect(screen.getByRole('img', { name: /iphone home screen/i })).toBeVisible();
    expect(screen.getByRole('img', { name: /android phone/i })).toBeVisible();
    expect(screen.getByRole('img', { name: /16 pixel icon enlarged/ })).toBeVisible();
    expect(screen.getByLabelText('Site name')).toHaveValue('Moon bakery');
    expect(screen.getByTestId('tab-preview')).toHaveTextContent('Moon bakery');

    await user.click(screen.getByRole('radio', { name: 'Fill the square' }));
    await user.click(screen.getByRole('radio', { name: 'Violet' }));
    const name = screen.getByLabelText('Site name');
    await user.clear(name);
    await user.type(name, 'Moon');
    await user.click(save());

    const [files, settings] = sent();
    expect(files[0]?.name).toBe('moon-bakery_logo.png');
    expect(settings).toMatchObject({
      name: 'moon-bakery-logo-icons.zip',
      site: { name: 'Moon', themeColor: '#ffffff' },
      look: { fit: 'cover', ground: { kind: 'solid', color: '#7c5cff' } },
    });
  });

  it('explains see-through on phones and warns about small pictures', async () => {
    const user = await setup(png('tiny.png'));
    expect(screen.getByText(/iPhones and Android need a filled square/)).toBeVisible();
    expect(screen.getByRole('note')).toHaveTextContent('200 pixels across');
    await user.click(screen.getByRole('radio', { name: 'Fill the square' }));
    expect(screen.getByRole('note')).toHaveTextContent('100 pixels across');
    await user.click(screen.getByRole('radio', { name: 'White' }));
    expect(screen.queryByText(/iPhones and Android need a filled square/)).toBeNull();
  });

  it('will not save with a broken bar colour', async () => {
    const user = await setup(png('logo.png'));
    const theme = screen.getByLabelText('Browser bar colour on phones');
    await user.clear(theme);
    await user.type(theme, '#12');
    expect(screen.getByRole('alert')).toHaveTextContent('Type a colour like');
    expect(save()).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Pick the browser bar colour'), {
      target: { value: '#4cc9f0' },
    });
    expect(save()).toBeEnabled();
    await user.click(save());
    expect(sent()[1].site.themeColor).toBe('#4cc9f0');
  });

  it('says so when the picture cannot be opened', async () => {
    const user = userEvent.setup();
    render(
      <MotionConfig reducedMotion="always">
        <FaviconTool tool={tool} />
      </MotionConfig>,
    );
    await user.upload(screen.getByTestId('file-input'), png('bad.png'));
    expect(await screen.findByRole('alert')).toHaveTextContent('bad.png could not be opened');
  });

  it('shows the big icon and the tags to paste', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['x'], { type: 'application/zip' }),
      preview: new Blob(['x'], { type: 'image/png' }),
      name: 'logo-icons.zip',
      files: ['favicon.ico', 'site.webmanifest'],
    };
    render(
      <MotionConfig reducedMotion="always">
        <FaviconTool tool={tool} />
      </MotionConfig>,
    );
    expect(screen.getByRole('heading', { name: 'Your icons are ready' })).toBeVisible();
    expect(screen.getByRole('img', { name: 'Your 512 pixel icon' })).toBeVisible();
    expect(screen.getByTestId('icon-tags')).toHaveTextContent('rel="apple-touch-icon"');
    expect(screen.getByRole('button', { name: 'Copy tags' })).toBeVisible();
  });
});

describe('FaviconTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi', file?: File) {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MotionConfig reducedMotion="always">
          <FaviconTool tool={tool} />
        </MotionConfig>
      </I18nProvider>,
    );
    if (file) await user.upload(screen.getByTestId('file-input'), file);
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('sets up the icons in Spanish', async () => {
    const user = await inLocale('es', png('tiny.png'));
    await screen.findByRole('heading', { name: 'Tus iconos' });
    expect(screen.getByRole('note')).toHaveTextContent('Tu imagen mide 200 píxeles de ancho');
    expect(screen.getByText(/iPhone y Android necesitan un cuadrado relleno/)).toBeVisible();
    expect(screen.getByRole('img', { name: /pestaña del navegador, a tamaño real/ })).toBeVisible();
    expect(screen.getByRole('img', { name: 'Icono de Apple de 180 píxeles' })).toBeVisible();
    expect(screen.getByText('tusitio.com')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Llenar el cuadrado' }));
    expect(screen.getByText(/Se recortan los lados/)).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Cielo' }));
    expect(screen.getByText('(Cielo)')).toBeVisible();
    const theme = screen.getByLabelText('Color de la barra del navegador en móviles');
    await user.clear(theme);
    await user.type(theme, '#12');
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe un color como #4cc9f0.');
    expect(screen.getByRole('button', { name: 'Guardar iconos' })).toBeDisabled();
  });

  it('says in Hindi when the picture cannot be opened', async () => {
    await inLocale('hi', png('bad.png'));
    expect(await screen.findByRole('alert')).toHaveTextContent('bad.png खुल नहीं सकी।');
  });

  it('shows the done card in Hindi', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['x'], { type: 'application/zip' }),
      preview: new Blob(['x'], { type: 'image/png' }),
      name: 'logo-icons.zip',
      files: ['favicon.ico', 'site.webmanifest'],
    };
    await inLocale('hi');
    expect(screen.getByRole('heading', { name: 'आपके आइकन तैयार हैं' })).toBeVisible();
    expect(screen.getByText(/2 फ़ाइलें: favicon.ico, site.webmanifest।/)).toBeVisible();
    expect(screen.getByRole('img', { name: 'आपका 512 पिक्सेल का आइकन' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'टैग कॉपी करें' })).toBeVisible();
  });
});
