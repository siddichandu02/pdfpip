import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import { DEFAULT_MARK_OPTIONS } from '../../lib/pdf/watermark-layout';
import { getTool, type ToolInfo } from '../../tools';
import type { WatermarkJob } from '../../workers/useWatermarkJob';
import { dialAngle } from './markMeasure';
import { WatermarkTool } from './WatermarkTool';

vi.mock('../drop/preview', () => ({
  isPdf: (f: File) => f.name.endsWith('.pdf'),
  makePreview: vi.fn(async () => ({ url: null, pages: 3 })),
  openPdfPages: vi.fn(async () => ({
    count: 3,
    render: vi.fn(async () => null),
    size: vi.fn(async () => ({ width: 612, height: 792 })),
    close: vi.fn(),
  })),
}));

const pic = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('./markPicture', () => ({
  PICTURE_ACCEPT: 'image/png',
  loadMarkPicture: pic.load,
}));

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as WatermarkJob,
  start: vi.fn(),
  reset: vi.fn(),
}));
vi.mock('../../workers/useWatermarkJob', () => ({
  useWatermarkJob: () => ({ job: state.job, start: state.start, reset: state.reset }),
}));

const tool = getTool('watermark') as ToolInfo;
const ui = () => (
  <MotionConfig reducedMotion="always">
    <WatermarkTool tool={tool} />
  </MotionConfig>
);

async function setup() {
  const user = userEvent.setup();
  const view = render(ui());
  const file = new File([new Uint8Array(64)], 'deal.pdf', { type: 'application/pdf' });
  await user.upload(screen.getByTestId('file-input'), [file]);
  await screen.findByTestId('mark-preview');
  return { user, file, ...view };
}

const save = () => screen.getByRole('button', { name: 'Add watermark' });
const layer = () => screen.queryByTestId('mark-layer');
const words = () => screen.getByRole('textbox', { name: 'Words' });

beforeEach(() => {
  state.job = { status: 'idle' };
  state.start.mockReset();
  state.reset.mockReset();
  pic.load.mockReset();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mark');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('WatermarkTool', () => {
  it('shows the words over a live preview of the page', async () => {
    await setup();
    expect(screen.getByText('All 3 pages get the same watermark.')).toBeVisible();
    expect(layer()?.querySelector('text')).toHaveTextContent('CONFIDENTIAL');
    expect(layer()).toHaveAttribute('data-count', '1');
    expect(save()).toBeEnabled();
  });

  it('follows the words, colour, layout and angle', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('button', { name: 'DRAFT' }));
    expect(words()).toHaveValue('DRAFT');
    expect(layer()?.querySelector('text')).toHaveTextContent('DRAFT');

    await user.click(screen.getByRole('radio', { name: 'Blue' }));
    expect(layer()?.querySelector('text')).toHaveAttribute('fill', 'rgb(33 89 204)');

    await user.click(screen.getByRole('radio', { name: 'Tiled across' }));
    expect(Number(layer()?.getAttribute('data-count'))).toBeGreaterThan(4);

    const dial = screen.getByRole('slider', { name: 'Angle' });
    dial.focus();
    await user.keyboard('{ArrowUp}');
    expect(dial).toHaveAttribute('aria-valuenow', '46');
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}');
    expect(dial).toHaveAttribute('aria-valuenow', '31');
    await user.click(screen.getByRole('button', { name: 'Upright' }));
    expect(dial).toHaveAttribute('aria-valuenow', '90');
  });

  it('turns the save button off without words, or with letters the font lacks', async () => {
    const { user } = await setup();
    await user.clear(words());
    expect(save()).toBeDisabled();
    expect(screen.getByText('Type some words to see them here')).toBeVisible();
    await user.type(words(), 'Привет');
    expect(save()).toBeDisabled();
    expect(words()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/can.t write/)).toBeVisible();
  });

  it('uses a picture and sends it to the worker', async () => {
    const { user, file } = await setup();
    const kinds = screen.getByRole('group', { name: 'Watermark' });
    await user.click(within(kinds).getByRole('radio', { name: 'Picture' }));
    expect(save()).toBeDisabled();
    pic.load.mockResolvedValue({
      name: 'logo.png',
      url: 'blob:logo',
      aspect: 2,
      image: { bytes: new Uint8Array([1, 2, 3]), type: 'png' },
    });
    await user.upload(
      screen.getByTestId('mark-picture-input'),
      new File(['x'], 'logo.png', { type: 'image/png' }),
    );
    expect(await screen.findByText('logo.png')).toBeVisible();
    expect(layer()?.querySelector('image')).toHaveAttribute('href', 'blob:logo');
    fireEvent.change(screen.getByRole('slider', { name: 'Strength' }), {
      target: { value: '60' },
    });
    await user.click(save());
    expect(state.start).toHaveBeenCalledWith({
      file,
      options: { ...DEFAULT_MARK_OPTIONS, kind: 'image', opacity: 0.6 },
      image: { bytes: new Uint8Array([1, 2, 3]), type: 'png' },
    });
  });

  it('says when a picture cannot be opened', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('radio', { name: 'Picture' }));
    pic.load.mockRejectedValue(new Error('bad'));
    await user.upload(
      screen.getByTestId('mark-picture-input'),
      new File(['x'], 'odd.png', { type: 'image/png' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('odd.png could not be opened');
  });

  it('sends the text options to the worker', async () => {
    const { user, file } = await setup();
    await user.click(screen.getByRole('button', { name: 'Flat' }));
    await user.click(save());
    expect(state.start).toHaveBeenCalledWith({
      file,
      options: { ...DEFAULT_MARK_OPTIONS, angle: 0 },
      image: undefined,
    });
  });

  it('shows the marks per page on the done card', () => {
    state.job = {
      status: 'done',
      blob: new Blob([new Uint8Array(2048)], { type: 'application/pdf' }),
      name: 'deal-watermarked.pdf',
      pages: 3,
      perPage: 12,
    };
    render(ui());
    expect(screen.getByText('3 pages, 12 marks on each, 2 KB.', { exact: false })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Change the watermark' })).toBeVisible();
  });
});

describe('dialAngle', () => {
  it('reads the pointer angle and snaps near the presets', () => {
    expect(dialAngle(10, 0)).toBe(0);
    expect(dialAngle(10, -10)).toBe(45);
    expect(dialAngle(10, -9)).toBe(45);
    expect(dialAngle(10, 5)).toBe(-27);
    expect(dialAngle(-3, -5)).toBe(90);
    expect(dialAngle(-3, 5)).toBe(-90);
  });
});

describe('WatermarkTool in another language', () => {
  async function inLocale(locale: 'es' | 'hi', withFile = true) {
    await loadMessages(locale);
    const user = userEvent.setup();
    render(
      <I18nProvider initial={locale}>
        <MemoryRouter>{ui()}</MemoryRouter>
      </I18nProvider>,
    );
    if (withFile) {
      await user.upload(
        screen.getByTestId('file-input'),
        new File([new Uint8Array(64)], 'trato.pdf', { type: 'application/pdf' }),
      );
      await screen.findByTestId('mark-preview');
    }
    return user;
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('starts with Spanish words and sends them', async () => {
    const user = await inLocale('es');
    expect(screen.getByText('Las 3 páginas llevan la misma marca de agua.')).toBeVisible();
    const field = screen.getByRole('textbox', { name: 'Palabras' });
    expect(field).toHaveValue('CONFIDENCIAL');
    expect(layer()?.querySelector('text')).toHaveTextContent('CONFIDENCIAL');
    await user.click(screen.getByRole('button', { name: 'BORRADOR' }));
    expect(field).toHaveValue('BORRADOR');
    await user.click(screen.getByRole('radio', { name: 'Azul' }));
    expect(screen.getByText('(Azul)')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Vertical' }));
    expect(screen.getByRole('slider', { name: 'Ángulo' })).toHaveAttribute(
      'aria-valuetext',
      '90 grados',
    );
    await user.click(screen.getByText('En mosaico'));
    expect(screen.getByText('30% del ancho de la página')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Página 2' }));
    await user.click(screen.getByRole('button', { name: 'Añadir marca de agua' }));
    expect(state.start.mock.calls.at(-1)?.[0].options).toMatchObject({
      text: 'BORRADOR',
      color: 'blue',
      angle: 90,
      layout: 'tiled',
    });
  });

  it('explains letters the built-in font cannot write in Hindi', async () => {
    const user = await inLocale('hi');
    const field = screen.getByRole('textbox', { name: 'शब्द' });
    // Hindi keeps the English quick words: the PDF's own font has no Devanagari.
    expect(field).toHaveValue('CONFIDENTIAL');
    await user.clear(field);
    await user.type(field, 'गोपनीय');
    expect(screen.getByText(/PDF का अपना फ़ॉन्ट .* नहीं लिख सकता/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'वॉटरमार्क लगाएं' })).toBeDisabled();
  });

  it('shows the done card in Hindi', async () => {
    state.job = {
      status: 'done',
      blob: new Blob(['x'], { type: 'application/pdf' }),
      name: 'trato-watermarked.pdf',
      pages: 3,
      perPage: 4,
    };
    await inLocale('hi', false);
    expect(screen.getByRole('heading', { name: 'आपका वॉटरमार्क लग गया' })).toBeVisible();
    expect(screen.getByText(/3 पेज, हर पेज पर 4 निशान/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'दूसरी PDF पर वॉटरमार्क लगाएं' })).toBeVisible();
  });
});
