import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { getTool, type ToolInfo } from '../../tools';
import type { PaletteSettings } from '../../workers/palette-protocol';
import type { PaletteJob } from '../../workers/usePaletteJob';
import { PaletteTool } from './PaletteTool';

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as PaletteJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../drop/preview', async (real) => ({
  ...(await real<typeof import('../drop/preview')>()),
  makePreview: vi.fn(async () => ({ url: null, pages: null })),
}));
vi.mock('../../workers/usePaletteJob', () => ({
  usePaletteJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));

/** Rows of colour: [r, g, b, rows]. */
function bands(rows: [number, number, number, number][]) {
  const width = 10;
  const height = rows.reduce((a, r) => a + r[3], 0);
  const data = new Uint8ClampedArray(width * height * 4);
  let y = 0;
  for (const [r, g, b, h] of rows) {
    for (let i = y * width; i < (y + h) * width; i++) data.set([r, g, b, 255], i * 4);
    y += h;
  }
  return { data, width, height };
}

// jsdom draws nothing, so stand in for the opened photos.
vi.mock('./usePalettePhotos', async (real) => {
  const mod = await real<typeof import('./usePalettePhotos')>();
  const { useMemo } = await import('react');
  return {
    ...mod,
    pixelAt: () => [255, 200, 0],
    usePalettePhotos: (items: { id: string; file: File }[]) => {
      const photos = useMemo(
        () =>
          items.map(({ id, file }) => ({
            id,
            file,
            canvas: Object.assign(document.createElement('canvas'), { width: 10, height: 10 }),
            sample: bands([
              [214, 40, 40, 50],
              [20, 131, 123, 30],
              [255, 227, 71, 15],
              [20, 33, 61, 5],
            ]),
          })),
        [items],
      );
      return { photos, ready: photos.length > 0, failed: [], waiting: 0 };
    },
  };
});

const tool = getTool('palette') as ToolInfo;
const jpg = (name: string) => new File(['x'], name, { type: 'image/jpeg' });
const chips = () => within(screen.getByTestId('chip-strip')).getAllByRole('listitem');
const sent = () => state.start.mock.calls.at(-1) as [File[], PaletteSettings];
const writeText = vi.fn(async () => {});

async function setup() {
  const user = userEvent.setup();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  render(
    <MotionConfig reducedMotion="always">
      <PaletteTool tool={tool} />
    </MotionConfig>,
  );
  await user.upload(screen.getByTestId('file-input'), jpg('sunset.jpg'));
  await screen.findByRole('heading', { name: 'The colours of your photo' });
  return user;
}

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  writeText.mockClear();
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('PaletteTool', () => {
  it('shows the main colours and copies one on click', async () => {
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'Fewer colours' }));
    await user.click(screen.getByRole('button', { name: 'Fewer colours' }));
    await user.click(screen.getByRole('button', { name: 'Fewer colours' }));
    expect(chips()).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Fewer colours' })).toBeDisabled();
    expect(chips()[0]).toHaveAttribute('data-hex', '#d62828');

    await user.click(screen.getByRole('button', { name: /^red, #D62828, \d+% of the photos/ }));
    expect(writeText).toHaveBeenCalledWith('#D62828');
    expect(within(chips()[0] as HTMLElement).getByText('Copied')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Red' })).toBeVisible();
    expect(screen.getByTestId('palette-code')).toHaveTextContent('--color-red: #d62828;');
  });

  it('sorts, picks colours by code or from the photo, and removes them', async () => {
    const user = await setup();
    await user.click(screen.getByRole('radio', { name: 'Light first' }));
    expect(chips()[0]).toHaveAttribute('data-hex', '#ffe347');

    await user.type(screen.getByLabelText('Add a colour by its code'), 'zz{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent(/six hex digits/);
    await user.clear(screen.getByLabelText('Add a colour by its code'));
    await user.type(screen.getByLabelText('Add a colour by its code'), '7c5cff{Enter}');
    expect(chips().at(-1)).toHaveAttribute('data-hex', '#7c5cff');

    await user.click(screen.getByTestId('palette-stage'));
    expect(chips().at(-1)).toHaveAttribute('data-hex', '#ffc800');
    expect(writeText).toHaveBeenLastCalledWith('#FFC800');

    await user.click(screen.getByRole('button', { name: 'Remove #7C5CFF' }));
    expect(chips().map((c) => c.getAttribute('data-hex'))).not.toContain('#7c5cff');
  });

  it('switches the code format', async () => {
    const user = await setup();
    await user.click(screen.getByRole('radio', { name: 'Tailwind' }));
    expect(screen.getByTestId('palette-code')).toHaveTextContent("red: '#d62828'");
    await user.click(screen.getByRole('button', { name: 'Copy Tailwind' }));
    expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining('palette: {'));
  });

  it('saves the palette as shown', async () => {
    const user = await setup();
    await user.click(screen.getByRole('radio', { name: 'Rainbow' }));
    await user.click(screen.getByRole('button', { name: 'Save palette' }));
    const [files, settings] = sent();
    expect(files.map((f) => f.name)).toEqual(['sunset.jpg']);
    expect(settings.name).toBe('sunset-palette.zip');
    expect(settings.swatches.map((s) => s.hex)).toEqual(
      chips().map((c) => c.getAttribute('data-hex')),
    );
  });

  it('shows the card and what is inside when done', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['z']),
      card: new Blob(['c']),
      name: 'sunset-palette.zip',
      files: ['palette-card.png', 'palette.css'],
    };
    render(
      <MotionConfig reducedMotion="always">
        <PaletteTool tool={tool} />
      </MotionConfig>,
    );
    expect(await screen.findByText('Your palette is saved')).toBeVisible();
    expect(screen.getByText(/palette-card\.png, palette\.css/)).toBeVisible();
    expect(screen.getByRole('img', { name: /palette card/ })).toBeVisible();
  });
});

describe('PaletteTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi', withPhoto = true) {
    await loadMessages(locale);
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(
      <I18nProvider initial={locale}>
        <MotionConfig reducedMotion="always">
          <PaletteTool tool={tool} />
        </MotionConfig>
      </I18nProvider>,
    );
    if (withPhoto) await user.upload(screen.getByTestId('file-input'), jpg('sunset.jpg'));
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('reads and copies colours in Spanish', async () => {
    const user = await inLocale('es');
    await screen.findByRole('heading', { name: 'Los colores de tu foto' });
    await user.click(screen.getByRole('radio', { name: 'Claros primero' }));
    expect(chips()[0]).toHaveAttribute('data-hex', '#ffe347');
    await user.type(screen.getByLabelText('Añadir un color por su código'), 'zz{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Usa seis dígitos hexadecimales');
    await user.click(screen.getByRole('button', { name: /^red, #D62828, \d+% de las fotos/ }));
    expect(writeText).toHaveBeenCalledWith('#D62828');
    expect(within(screen.getByTestId('chip-strip')).getByText('Copiado')).toBeVisible();
    expect(screen.getByTestId('contrast-white')).toHaveTextContent(
      /Como texto sobre blanco[\d,]+ a 1: /,
    );
    await user.click(screen.getByRole('radio', { name: 'Tailwind' }));
    expect(screen.getByRole('button', { name: 'Copiar Tailwind' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Guardar paleta' })).toBeEnabled();
  });

  it('shows the done card in Hindi', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['z']),
      card: new Blob(['c']),
      name: 'sunset-palette.zip',
      files: ['palette-card.png', 'palette.css'],
    };
    await inLocale('hi', false);
    expect(await screen.findByText('आपका पैलेट सेव हो गया')).toBeVisible();
    expect(screen.getByText(/अंदर: palette-card\.png, palette\.css।/)).toBeVisible();
    expect(screen.getByRole('img', { name: /पैलेट कार्ड/ })).toBeVisible();
    expect(screen.getByRole('button', { name: 'दूसरी फ़ोटो पढ़ें' })).toBeVisible();
  });
});
